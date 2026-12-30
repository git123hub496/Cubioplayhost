import { censorMapTitleForDisplay } from './profanityFilter.ts';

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

export interface AiLabTrainingContext {
  trainedMapsCount: number;
  beatenMapsCount: number;
  totalGenerations: number;
  totalEpisodes: number;
  avgBestProgressPct: number;
  beatenMapIds: string[];
  hardThemes: string[];
  deathHotspotsCount: number;
  jumpSpotsCount: number;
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
  aiLab?: AiLabTrainingContext;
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
  aiLabTrainedMapsCount?: number;
  aiLabBeatenMapsCount?: number;
  aiLabGenerations?: number;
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

export const ALL_STANDARD_ELEMENTS = [
  'grass',
  'ground',
  'ice',
  'slime',
  'beatblock',
  'water',
  'platform',
  'movingplatform',
  'fallingplatform',
  'crumble',
  'spike',
  'lava',
  'sawblade',
  'blackhole',
  'chaser',
  'hopper',
  'flyer',
  'turret',
  'shieldguard',
  'spider',
  'spikeball',
  'boss',
  'spring',
  'bouncewall',
  'boostpad',
  'windfan',
  'bumperorb',
  'switchblock',
  'bridgeblock',
  'trigger',
  'spawner',
  'scaleblock',
  'invisibilitytoken',
  'portal',
  'gravityflip',
  'gravitypipe',
  'trapdoor',
  'crate',
  'fogzone',
  'starcoin',
  'key',
  'lockeddoor',
  'chest',
  'coin',
  'checkpoint',
  'flag',
  'coinvault',
  'spawn',
  'text',
  'arrow',
  'tree',
  'pinetree',
  'bush',
  'flower',
  'rock',
  'lantern',
  'fence',
  'signpost',
  'conveyor',
  'glassblock',
  'metal',
  'brick',
  'wood',
  'stone',
  'girder',
  'scaffold',
  'pillar',
  'particleemitter',
  'dashring',
  'laserbeam',
  'shieldorb',
  'cloudpad',
  'dragonegg',
  'door',
  'exp_rainbow_bounce',
  'exp_surprise_box',
  'exp_turbo_ice',
  'exp_zero_g_zone',
] as const;

export const HALLOWEEN_SEASONAL_ELEMENTS = ['pumpkin', 'jackolantern'] as const;
export const CHRISTMAS_SEASONAL_ELEMENTS = [
  'snowman',
  'present',
  'christmastree',
  'candycane',
] as const;
export const THANKSGIVING_SEASONAL_ELEMENTS = [
  'turkey',
  'cornucopia',
  'pumpkinpie',
  'haybale',
] as const;

export function stripEmojisLocal(str: string): string {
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
        .slice(0, 20)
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
      ? raw.localWorldThemes
          .map((t: any) => stripEmojisLocal(String(t || '')).slice(0, 32))
          .filter(Boolean)
          .slice(0, 12)
      : [],
    localAddonsCount: clampNum(Number(raw.localAddonsCount || 0), 0, 200),
    localPluginsCount: clampNum(Number(raw.localPluginsCount || 0), 0, 200),
    installedPluginsCount: clampNum(Number(raw.installedPluginsCount || 0), 0, 200),
    preferredDifficulty: ['Easy', 'Normal', 'Hard', 'Insane'].includes(
      String(raw.preferredDifficulty || '')
    )
      ? String(raw.preferredDifficulty)
      : 'Normal',
    preferredLength: ['short', 'medium', 'long'].includes(String(raw.preferredLength || ''))
      ? String(raw.preferredLength)
      : 'medium',
    preferredThemes: Array.isArray(raw.preferredThemes)
      ? raw.preferredThemes
          .map((t: any) => stripEmojisLocal(String(t || '')).slice(0, 32))
          .filter(Boolean)
          .slice(0, 8)
      : [],
    preferredStyles: Array.isArray(raw.preferredStyles)
      ? raw.preferredStyles
          .map((s: any) => stripEmojisLocal(String(s || '')).slice(0, 24))
          .filter(Boolean)
          .slice(0, 6)
      : [],
    ...(raw.aiLab && typeof raw.aiLab === 'object'
      ? {
          aiLab: {
            trainedMapsCount: clampNum(Number(raw.aiLab.trainedMapsCount || 0), 0, 500),
            beatenMapsCount: clampNum(Number(raw.aiLab.beatenMapsCount || 0), 0, 500),
            totalGenerations: clampNum(Number(raw.aiLab.totalGenerations || 0), 0, 1_000_000),
            totalEpisodes: clampNum(Number(raw.aiLab.totalEpisodes || 0), 0, 50_000_000),
            avgBestProgressPct: clampNum(Number(raw.aiLab.avgBestProgressPct || 0), 0, 100),
            beatenMapIds: Array.isArray(raw.aiLab.beatenMapIds)
              ? raw.aiLab.beatenMapIds
                  .map((id: any) => String(id || '').slice(0, 80))
                  .filter(Boolean)
                  .slice(0, 40)
              : [],
            hardThemes: Array.isArray(raw.aiLab.hardThemes)
              ? raw.aiLab.hardThemes
                  .map((t: any) => stripEmojisLocal(String(t || '')).slice(0, 32))
                  .filter(Boolean)
                  .slice(0, 8)
              : [],
            deathHotspotsCount: clampNum(Number(raw.aiLab.deathHotspotsCount || 0), 0, 50_000),
            jumpSpotsCount: clampNum(Number(raw.aiLab.jumpSpotsCount || 0), 0, 50_000),
          },
        }
      : {}),
    storageKeysCount: clampNum(Number(raw.storageKeysCount || 0), 0, 1000),
    storageBytes: clampNum(Number(raw.storageBytes || 0), 0, 50_000_000),
    updatedAt: new Date().toISOString(),
  };
}

const SOLID_FOR_MOTIF = new Set([
  'grass',
  'ground',
  'ice',
  'slime',
  'metal',
  'brick',
  'wood',
  'stone',
  'girder',
  'scaffold',
  'glassblock',
  'conveyor',
  'beatblock',
  'platform',
  'movingplatform',
  'fallingplatform',
  'crumble',
  'gravitypipe',
  'trapdoor',
  'bridgeblock',
  'haybale',
  'bouncewall',
  'cloudpad',
]);

const STANDABLE_SURFACE_SET = new Set([
  'grass',
  'ground',
  'ice',
  'slime',
  'metal',
  'brick',
  'wood',
  'stone',
  'girder',
  'scaffold',
  'glassblock',
  'conveyor',
  'beatblock',
  'platform',
  'movingplatform',
  'fallingplatform',
  'crumble',
  'gravitypipe',
  'trapdoor',
  'bridgeblock',
  'haybale',
  'cloudpad',
]);

const ENEMY_TYPES_SET = new Set([
  'chaser',
  'hopper',
  'flyer',
  'turret',
  'shieldguard',
  'spider',
  'spikeball',
  'boss',
  'dragonegg',
  'spawner',
]);

const HAZARD_TYPES_SET = new Set([
  'spike',
  'lava',
  'sawblade',
  'laserbeam',
  'blackhole',
  ...ENEMY_TYPES_SET,
]);

function extractMotifsFromMap(map: CorpusMapInput): LearnedMotifSegment[] {
  const els = (map.elements || [])
    .filter(
      (e) =>
        e && typeof e.type === 'string' && e.type !== 'spawn' && e.type !== 'flag' && e.type !== 'coinvault'
    )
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

    if (segmentEls.length < 3 || segmentEls.length > 18) continue;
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
      if (e.switchColor) copy.switchColor = e.switchColor;
      return copy;
    });

    const spanPx = clampNum(snap16(maxRight), 192, 544);
    const hasPortal = normalized.some((e) => e.type === 'portal');
    const hasPuzzle = normalized.some((e) =>
      ['key', 'lockeddoor', 'switchblock', 'bridgeblock', 'crate', 'gravityflip'].includes(e.type)
    );
    const hasEnemy = normalized.some((e) => ENEMY_TYPES_SET.has(e.type));
    const hasClimb = normalized.some(
      (e) => Number(e.dy || 0) <= -80 || e.type === 'spring' || e.type === 'windfan'
    );
    const hasHazard = normalized.some((e) => ['spike', 'lava', 'sawblade', 'blackhole', 'laserbeam'].includes(e.type));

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
      const span =
        spawn && flag ? Math.abs(Math.round(Number(flag.x || 0) - Number(spawn.x || 0))) : 800;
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
    const aiLabBeatenBoost =
      storage.aiLab && storage.aiLab.beatenMapIds.includes(m.id) ? 6 : 0;
    for (const seg of mapMotifs) {
      motifs.push(aiLabBeatenBoost > 0 ? { ...seg, score: seg.score + aiLabBeatenBoost } : seg);
    }
  }

  for (const wt of storage.localWorldThemes) {
    themeCounts[wt] = (themeCounts[wt] || 0) + 2;
  }
  for (const pt of storage.preferredThemes || []) {
    themeCounts[pt] = (themeCounts[pt] || 0) + 3;
  }
  if (storage.aiLab && storage.aiLab.trainedMapsCount > 0) {
    // Reward fair checkpoint placement when AI Lab finds tough themes with repeated deaths
    if (storage.aiLab.hardThemes.length > 0 && storage.aiLab.deathHotspotsCount > 0) {
      checkpointMaps += Math.min(3, storage.aiLab.hardThemes.length);
    }
    for (const ht of storage.aiLab.hardThemes) {
      themeCounts[ht] = (themeCounts[ht] || 0) + 1;
    }
  }

  // Incorporate structural PaperWhite & Retro level grammar priors (never copying maps verbatim)
  const grammarMotifs: LearnedMotifSegment[] = [
    {
      id: 'grammar_pw_stairs',
      sourceTitle: 'PaperWhite Grammar: Stairs & Coin Arc',
      source: 'cloud',
      theme: 'Grassland',
      difficulty: 'Normal',
      category: 'coins',
      score: 12,
      spanPx: 416,
      elements: [
        { type: 'platform', dx: 48, dy: -56, width: 104, height: 22 },
        { type: 'coin', dx: 88, dy: -96, width: 24, height: 24 },
        { type: 'platform', dx: 192, dy: -112, width: 104, height: 22 },
        { type: 'coin', dx: 232, dy: -152, width: 24, height: 24 },
        { type: 'grass', dx: 336, dy: -64, width: 160, height: 160 },
      ],
    },
    {
      id: 'grammar_pw_spring_cliff',
      sourceTitle: 'PaperWhite Grammar: Spring Cliff',
      source: 'cloud',
      theme: 'Grassland',
      difficulty: 'Normal',
      category: 'climb',
      score: 11,
      spanPx: 384,
      elements: [
        { type: 'stone', dx: 32, dy: 16, width: 112, height: 160 },
        { type: 'spring', dx: 72, dy: -16, width: 32, height: 32 },
        { type: 'coin', dx: 144, dy: -128, width: 24, height: 24 },
        { type: 'grass', dx: 208, dy: -128, width: 176, height: 220 },
      ],
    },
    {
      id: 'grammar_retro_dual_sky',
      sourceTitle: 'Retro Grammar: Dual Skyway Alcove',
      source: 'cloud',
      theme: 'Grassland',
      difficulty: 'Hard',
      category: 'enemy',
      score: 12,
      spanPx: 368,
      elements: [
        { type: 'grass', dx: 16, dy: 0, width: 288, height: 160 },
        { type: 'platform', dx: 96, dy: -84, width: 112, height: 22 },
        { type: 'starcoin', dx: 136, dy: -128, width: 32, height: 32 },
        { type: 'chaser', dx: 192, dy: -30, width: 30, height: 30, patrolRange: 100, chaseSpeed: 2.2 },
      ],
    },
    {
      id: 'grammar_retro_crumble_chasm',
      sourceTitle: 'Retro Grammar: Crumble Chasm',
      source: 'cloud',
      theme: 'Underground',
      difficulty: 'Hard',
      category: 'gap',
      score: 10,
      spanPx: 448,
      elements: [
        { type: 'crumble', dx: 48, dy: -16, width: 80, height: 22 },
        { type: 'crumble', dx: 176, dy: -32, width: 80, height: 22 },
        { type: 'crumble', dx: 304, dy: -16, width: 80, height: 22 },
        { type: 'stone', dx: 416, dy: 0, width: 144, height: 160 },
      ],
    },
  ];
  for (const gm of grammarMotifs) {
    motifs.push(gm);
  }

  motifs.sort((a, b) => b.score - a.score);
  const topMotifs = motifs.slice(0, 180);

  const transitions: Record<string, Array<{ type: string; weight: number }>> = {};
  for (const [fromType, nextMap] of transitionCounts.entries()) {
    transitions[fromType] = Array.from(nextMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([type, weight]) => ({ type, weight }));
  }

  const topElements = Array.from(elementFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 16)
    .map(([type, count]) => ({ type, count }));

  const sampleMapTitles = allMaps
    .filter((m) => m.verified && m.elements.length >= 10)
    .sort((a, b) => b.likesCount * 20 + b.playCount - (a.likesCount * 20 + a.playCount))
    .slice(0, 8)
    .map((m) => m.title);

  const stats: InHouseTrainingStats = {
    modelName: 'cubio-v3',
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
    checkpointRatePct:
      humanVerifiedCount > 0 ? Math.round((checkpointMaps / humanVerifiedCount) * 100) : 65,
    themeCounts,
    topElements,
    sampleMapTitles,
    preferredThemes: storage.preferredThemes || [],
    preferredDifficulty: storage.preferredDifficulty || 'Normal',
    aiLabTrainedMapsCount: storage.aiLab?.trainedMapsCount || 0,
    aiLabBeatenMapsCount: storage.aiLab?.beatenMapsCount || 0,
    aiLabGenerations: storage.aiLab?.totalGenerations || 0,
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

export interface PromptIntent {
  theme: string;
  difficulty: 'Easy' | 'Normal' | 'Hard' | 'Insane';
  gameMode: 'classic' | 'coin_hunt' | 'speed_trial' | 'hardcore' | 'low_gravity';
  direction: 'forward' | 'backwards' | 'vertical' | 'branching';
  length: 'short' | 'medium' | 'long';
  wantsNoText: boolean;
  wantsNoEnemies: boolean;
  wantsNoSpikes: boolean;
  wantsNoLava: boolean;
  wantsNoWater: boolean;
  wantsNoSaws: boolean;
  wantsNoFalling: boolean;
  wantsNoBlackHoles: boolean;
  wantsNoFog: boolean;
  wantsCheckpoint: boolean;
  wantsUseEverything: boolean;
  mechanics: Set<string>;
  explicitElements: Set<string>;
  forbiddenElements: Set<string>;
  requestedCounts: Map<string, number>;
  keywords: string[];
}

const ELEMENT_PHRASE_MATCHERS: Array<{ pattern: RegExp; element: string; mech?: string }> = [
  { pattern: /\b(springs?|jump\s*pads?|trampolines?|bouncers?)\b/gi, element: 'spring', mech: 'spring' },
  { pattern: /\b(bounce\s*walls?|wall\s*jumps?|wall\s*bounces?)\b/gi, element: 'bouncewall', mech: 'bouncewall' },
  { pattern: /\b(boost\s*pads?|speed\s*pads?|turbo\s*pads?|dash\s*pads?)\b/gi, element: 'boostpad', mech: 'boostpad' },
  { pattern: /\b(dash\s*rings?|air\s*rings?|boost\s*rings?)\b/gi, element: 'dashring', mech: 'dashring' },
  { pattern: /\b(bumper\s*orbs?|pinball\s*bumpers?|bumpers?|orbs?)\b/gi, element: 'bumperorb', mech: 'bumperorb' },
  { pattern: /\b(wind\s*fans?|fans?|gusts?|updrafts?)\b/gi, element: 'windfan', mech: 'windfan' },
  { pattern: /\b(portals?|teleporters?|warp\s*gates?|warps?)\b/gi, element: 'portal', mech: 'portal' },
  { pattern: /\b(gravity\s*flips?|upside\s*down|invert\s*gravity|anti[\s-]*gravity)\b/gi, element: 'gravityflip', mech: 'gravityflip' },
  { pattern: /\b(gravity\s*pipes?|warp\s*pipes?|bend\s*pipes?|pipes?)\b/gi, element: 'gravitypipe', mech: 'gravitypipe' },
  { pattern: /\b(trap\s*doors?|hatches?)\b/gi, element: 'trapdoor', mech: 'trapdoor' },
  { pattern: /\b(crates?|push\s*crates?|push\s*boxes?|wooden\s*boxes?)\b/gi, element: 'crate', mech: 'crate' },
  { pattern: /\b(fog\s*zones?|foggy|fog|dark\s*zones?|mist)\b/gi, element: 'fogzone', mech: 'fogzone' },
  { pattern: /\b(black\s*holes?|singularities?|vortex)\b/gi, element: 'blackhole', mech: 'blackhole' },
  { pattern: /\b(locked\s*doors?|key\s*doors?)\b/gi, element: 'lockeddoor', mech: 'key_door' },
  { pattern: /\b(doors?|doorways?|warping\s*doors?)\b/gi, element: 'door', mech: 'door' },
  { pattern: /\b(keys?|gold\s*keys?)\b/gi, element: 'key', mech: 'key_door' },
  { pattern: /\b(switch\s*blocks?|switches?|buttons?|levers?)\b/gi, element: 'switchblock', mech: 'switch_bridge' },
  { pattern: /\b(bridge\s*blocks?|drawbridges?|toggle\s*bridges?|bridges?)\b/gi, element: 'bridgeblock', mech: 'switch_bridge' },
  { pattern: /\b(scale\s*blocks?|size\s*blocks?|shrink\s*blocks?|grow\s*blocks?|giant\s*blocks?|shrink|grow)\b/gi, element: 'scaleblock', mech: 'scaleblock' },
  { pattern: /\b(invisibility\s*tokens?|invisibility|stealth\s*tokens?|cloak)\b/gi, element: 'invisibilitytoken', mech: 'invisibilitytoken' },
  { pattern: /\b(shield\s*orbs?|shields?|armor\s*orbs?)\b/gi, element: 'shieldorb', mech: 'shieldorb' },
  { pattern: /\b(cloud\s*pads?|clouds?|cloud\s*platforms?)\b/gi, element: 'cloudpad', mech: 'cloudpad' },
  { pattern: /\b(moving\s*platforms?|gliders?|elevators?|moving\s*ledges?)\b/gi, element: 'movingplatform', mech: 'movingplatform' },
  { pattern: /\b(falling\s*platforms?|drop\s*platforms?|unstable\s*platforms?)\b/gi, element: 'fallingplatform', mech: 'fallingplatform' },
  { pattern: /\b(crumbles?|crumbling\s*blocks?|fragile\s*blocks?|breakable\s*blocks?)\b/gi, element: 'crumble', mech: 'crumble' },
  { pattern: /\b(beat\s*blocks?|rhythm\s*blocks?|tempo\s*blocks?)\b/gi, element: 'beatblock', mech: 'beatblock' },
  { pattern: /\b(conveyors?|conveyor\s*belts?|belts?)\b/gi, element: 'conveyor', mech: 'conveyor' },
  { pattern: /\b(ice\s*blocks?|slippery\s*ice|ice|glacier|frost)\b/gi, element: 'ice', mech: 'ice' },
  { pattern: /\b(slime\s*blocks?|slimes?|bouncy\s*slime)\b/gi, element: 'slime', mech: 'slime' },
  { pattern: /\b(water|pools?|ocean|swim|swimming|underwater|lakes?)\b/gi, element: 'water', mech: 'water' },
  { pattern: /\b(saw\s*blades?|saws?|buzzsaws?|spinning\s*blades?)\b/gi, element: 'sawblade', mech: 'sawblade' },
  { pattern: /\b(laser\s*beams?|lasers?|beams?)\b/gi, element: 'laserbeam', mech: 'laserbeam' },
  { pattern: /\b(lava|magma)\b/gi, element: 'lava', mech: 'lava' },
  { pattern: /\b(spikes?|thorns?)\b/gi, element: 'spike', mech: 'spike' },
  { pattern: /\b(star\s*coins?|secret\s*stars?)\b/gi, element: 'starcoin', mech: 'starcoin' },
  { pattern: /\b(chests?|treasure\s*chests?|loot\s*chests?)\b/gi, element: 'chest', mech: 'chest' },
  { pattern: /\b(coin\s*vaults?|vaults?)\b/gi, element: 'coinvault', mech: 'coinvault' },
  { pattern: /\b(coins?|gold\s*coins?)\b/gi, element: 'coin', mech: 'coin' },
  { pattern: /\b(bosses?|boss\s*fights?|boss\s*battles?|boss)\b/gi, element: 'boss', mech: 'boss' },
  { pattern: /\b(dragon\s*eggs?|dragons?)\b/gi, element: 'dragonegg', mech: 'dragonegg' },
  { pattern: /\b(shield\s*guards?|guards?|knights?)\b/gi, element: 'shieldguard', mech: 'shieldguard' },
  { pattern: /\b(spiders?|ceiling\s*spiders?|arachnids?)\b/gi, element: 'spider', mech: 'spider' },
  { pattern: /\b(turrets?|cannons?|blasters?)\b/gi, element: 'turret', mech: 'turret' },
  { pattern: /\b(flyers?|flying\s*enemies?|bats?|drones?)\b/gi, element: 'flyer', mech: 'flyer' },
  { pattern: /\b(hoppers?|frogs?|jumpers?)\b/gi, element: 'hopper', mech: 'hopper' },
  { pattern: /\b(spike\s*balls?|rollers?)\b/gi, element: 'spikeball', mech: 'spikeball' },
  { pattern: /\b(chasers?|patrols?|enemies|monsters|bad\s*guys?)\b/gi, element: 'chaser', mech: 'chaser' },
  { pattern: /\b(spawners?|enemy\s*spawners?)\b/gi, element: 'spawner', mech: 'spawner' },
  { pattern: /\b(triggers?|event\s*triggers?)\b/gi, element: 'trigger', mech: 'trigger' },
  { pattern: /\b(checkpoints?|save\s*flags?)\b/gi, element: 'checkpoint', mech: 'checkpoint' },
  { pattern: /\b(glass\s*blocks?|glass)\b/gi, element: 'glassblock', mech: 'glassblock' },
  { pattern: /\b(metal\s*blocks?|steel|iron)\b/gi, element: 'metal', mech: 'metal' },
  { pattern: /\b(brick\s*blocks?|bricks?)\b/gi, element: 'brick', mech: 'brick' },
  { pattern: /\b(wood\s*blocks?|wood|timber|planks?)\b/gi, element: 'wood', mech: 'wood' },
  { pattern: /\b(stone\s*blocks?|stone|cobble)\b/gi, element: 'stone', mech: 'stone' },
  { pattern: /\b(girders?|steel\s*beams?|i[\s-]*beams?)\b/gi, element: 'girder', mech: 'girder' },
  { pattern: /\b(scaffolds?|scaffolding)\b/gi, element: 'scaffold', mech: 'scaffold' },
  { pattern: /\b(pillars?|columns?|ruins?)\b/gi, element: 'pillar', mech: 'pillar' },
  { pattern: /\b(particle\s*emitters?|emitters?|sparks?|embers?)\b/gi, element: 'particleemitter', mech: 'particleemitter' },
  { pattern: /\b(pine\s*trees?|pines?|evergreens?)\b/gi, element: 'pinetree', mech: 'pinetree' },
  { pattern: /\b(trees?|oak\s*trees?)\b/gi, element: 'tree', mech: 'tree' },
  { pattern: /\b(bushes?|shrubs?)\b/gi, element: 'bush', mech: 'bush' },
  { pattern: /\b(flowers?|wildflowers?)\b/gi, element: 'flower', mech: 'flower' },
  { pattern: /\b(rocks?|boulders?)\b/gi, element: 'rock', mech: 'rock' },
  { pattern: /\b(lanterns?|street\s*lamps?|lamps?)\b/gi, element: 'lantern', mech: 'lantern' },
  { pattern: /\b(fences?|wooden\s*fences?)\b/gi, element: 'fence', mech: 'fence' },
  { pattern: /\b(signposts?|signs?)\b/gi, element: 'signpost', mech: 'signpost' },
  { pattern: /\b(arrows?|direction\s*arrows?)\b/gi, element: 'arrow', mech: 'arrow' },
  { pattern: /\b(text\s*labels?|texts?)\b/gi, element: 'text', mech: 'text' },
  { pattern: /\b(jack[\s-]*o[\s-]*lanterns?)\b/gi, element: 'jackolantern', mech: 'jackolantern' },
  { pattern: /\b(pumpkins?)\b/gi, element: 'pumpkin', mech: 'pumpkin' },
  { pattern: /\b(snowmen|snowman)\b/gi, element: 'snowman', mech: 'snowman' },
  { pattern: /\b(presents?|gifts?)\b/gi, element: 'present', mech: 'present' },
  { pattern: /\b(christmas\s*trees?|xmas\s*trees?)\b/gi, element: 'christmastree', mech: 'christmastree' },
  { pattern: /\b(candy\s*canes?)\b/gi, element: 'candycane', mech: 'candycane' },
  { pattern: /\b(turkeys?)\b/gi, element: 'turkey', mech: 'turkey' },
  { pattern: /\b(cornucopias?)\b/gi, element: 'cornucopia', mech: 'cornucopia' },
  { pattern: /\b(pumpkin\s*pies?|pies?)\b/gi, element: 'pumpkinpie', mech: 'pumpkinpie' },
  { pattern: /\b(hay\s*bales?|hay)\b/gi, element: 'haybale', mech: 'haybale' },
];

export function analyzePromptIntent(
  prompt: string,
  requestedTheme: string,
  requestedDifficulty: string,
  requestedGameMode: string,
  model: TrainedCorpusModel
): PromptIntent {
  const cleanPrompt = stripEmojisLocal(prompt);
  const lower = cleanPrompt.toLowerCase();
  const keywords = lower.split(/[^a-z0-9]+/).filter((w) => w.length >= 2);

  let theme = 'Grassland';
  if (requestedTheme && requestedTheme !== 'Auto' && requestedTheme !== 'Custom') {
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
  } else if (/\b(christmas|xmas|snow|winter|santa|holiday|candycane|arctic)\b/.test(lower)) {
    theme = 'Christmas';
  } else if (/\b(thanksgiving|autumn|fall|harvest|turkey|hay)\b/.test(lower)) {
    theme = 'Thanksgiving';
  } else if (/\b(paper|paperwhite|sketch|notebook)\b/.test(lower)) {
    theme = 'Paper';
  } else if (/\b(retro|8bit|pixel|arcade|classic)\b/.test(lower)) {
    theme = 'Retro';
  } else if (/\b(new world|crystal|skyline)\b/.test(lower)) {
    theme = 'New World';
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
  } else if (/\b(easy|chill|relax|beginner|casual|simple|gentle)\b/.test(lower)) {
    difficulty = 'Easy';
  } else if (
    ['Easy', 'Normal', 'Hard', 'Insane'].includes(model.storage.preferredDifficulty || '')
  ) {
    difficulty = model.storage.preferredDifficulty as PromptIntent['difficulty'];
  }

  let gameMode: PromptIntent['gameMode'] = 'classic';
  if (
    ['classic', 'coin_hunt', 'speed_trial', 'hardcore', 'low_gravity'].includes(requestedGameMode)
  ) {
    gameMode = requestedGameMode as PromptIntent['gameMode'];
  } else if (/\b(coin\s*hunt|vault|collect\s*all|all\s*coins|treasure\s*hunt)\b/.test(lower)) {
    gameMode = 'coin_hunt';
  } else if (/\b(speed\s*trial|speedrun|timed|countdown|time\s*attack)\b/.test(lower)) {
    gameMode = 'speed_trial';
  } else if (/\b(hardcore|one\s*life|permadeath)\b/.test(lower)) {
    gameMode = 'hardcore';
  } else if (/\b(low\s*gravity|moon\s*gravity|floaty|zero\s*g)\b/.test(lower)) {
    gameMode = 'low_gravity';
  }

  let direction: PromptIntent['direction'] = 'forward';
  if (/\b(backward|backwards|right to left|right-to-left|reverse)\b/.test(lower)) {
    direction = 'backwards';
  } else if (/\b(vertical|tower|climb|skyward|ascend|shaft|tall)\b/.test(lower)) {
    direction = 'vertical';
  } else if (/\b(branch|branching|split|secret|hub|maze|alternate|multi[\s-]*path)\b/.test(lower)) {
    direction = 'branching';
  }

  const wantsUseEverything =
    /\b(use\s+everything|all\s+the\s+things|every\s+element|every\s+block|every\s+item|everything\s+in\s+(?:the\s+)?game|all\s+elements|all\s+mechanics|all\s+blocks|all\s+items|mega\s+showcase)\b/.test(
      lower
    );

  let length: PromptIntent['length'] = 'medium';
  if (/\b(tiny|short|mini|quick|compact|small)\b/.test(lower) && !wantsUseEverything) {
    length = 'short';
  } else if (/\b(long|huge|giant|epic|mega|massive|marathon|big)\b/.test(lower) || wantsUseEverything) {
    length = 'long';
  } else if (model.storage.preferredLength === 'short' || model.storage.preferredLength === 'long') {
    length = model.storage.preferredLength;
  }

  // Segment clauses on negation triggers so negative phrasing doesn't register positive elements
  const negativeMatches: string[] = [];
  const negativePhraseRe = /\b(?:no|without|zero|avoid|skip|remove|delete|never\s+use|don'?t\s+use|do\s+not\s+use)\s+([^.,;!?]+)/gi;
  let negM: RegExpExecArray | null;
  let positiveOnlyText = lower;
  while ((negM = negativePhraseRe.exec(lower)) !== null) {
    negativeMatches.push(negM[1]);
    positiveOnlyText = positiveOnlyText.replace(negM[0], ' ');
  }

  const forbiddenElements = new Set<string>();
  const negativeCorpus = negativeMatches.join(' , ');

  const wantsNoText = /\b(text|texts|signs?|signposts?|labels?|words?)\b/.test(negativeCorpus);
  const wantsNoEnemies = /\b(enemies|enemy|monsters?|bad\s*guys?|bosses?|mobs?)\b/.test(negativeCorpus) || /\bpeaceful\b/.test(lower);
  const wantsNoSpikes = /\b(spikes?|thorns?)\b/.test(negativeCorpus);
  const wantsNoLava = /\b(lava|magma|fire)\b/.test(negativeCorpus);
  const wantsNoWater = /\b(water|pools?|swim|ocean)\b/.test(negativeCorpus);
  const wantsNoSaws = /\b(saws?|sawblades?|blades?)\b/.test(negativeCorpus);
  const wantsNoFalling = /\b(falling\s*platforms?|crumble|fragile)\b/.test(negativeCorpus);
  const wantsNoBlackHoles = /\b(black\s*holes?|vortex)\b/.test(negativeCorpus);
  const wantsNoFog = /\b(fog|fog\s*zones?|darkness|mist)\b/.test(negativeCorpus);
  const wantsNoCheckpoints = /\b(checkpoints?|save\s*flags?)\b/.test(negativeCorpus);

  if (wantsNoText) {
    forbiddenElements.add('text');
    forbiddenElements.add('signpost');
  }
  if (wantsNoEnemies) {
    ENEMY_TYPES_SET.forEach((e) => forbiddenElements.add(e));
  }
  if (/\bboss(es)?\b/.test(negativeCorpus)) forbiddenElements.add('boss');
  if (wantsNoSpikes) forbiddenElements.add('spike');
  if (wantsNoLava) forbiddenElements.add('lava');
  if (wantsNoWater) forbiddenElements.add('water');
  if (wantsNoSaws) forbiddenElements.add('sawblade');
  if (wantsNoFalling) {
    forbiddenElements.add('fallingplatform');
    forbiddenElements.add('crumble');
  }
  if (wantsNoBlackHoles) forbiddenElements.add('blackhole');
  if (wantsNoFog) forbiddenElements.add('fogzone');

  for (const matcher of ELEMENT_PHRASE_MATCHERS) {
    matcher.pattern.lastIndex = 0;
    if (matcher.pattern.test(negativeCorpus)) {
      forbiddenElements.add(matcher.element);
    }
  }

  const mechanics = new Set<string>();
  const explicitElements = new Set<string>();
  const requestedCounts = new Map<string, number>();

  for (const matcher of ELEMENT_PHRASE_MATCHERS) {
    matcher.pattern.lastIndex = 0;
    if (matcher.pattern.test(positiveOnlyText)) {
      if (!forbiddenElements.has(matcher.element)) {
        explicitElements.add(matcher.element);
        if (matcher.mech) mechanics.add(matcher.mech);
      }
    }
  }

  // Extract explicit numeric counts like "5 springs", "three portals", "4 chests"
  const wordNumbers: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    ten: 10,
  };
  const countRegex = /\b(\d+|one|two|three|four|five|six|seven|eight|ten)\s+([a-z]+(?:\s+[a-z]+)?)/gi;
  let cm: RegExpExecArray | null;
  while ((cm = countRegex.exec(positiveOnlyText)) !== null) {
    const rawNum = cm[1].toLowerCase();
    const numVal = /^\d+$/.test(rawNum) ? parseInt(rawNum, 10) : wordNumbers[rawNum] || 0;
    if (numVal < 1 || numVal > 24) continue;
    const phrase = cm[2];
    for (const matcher of ELEMENT_PHRASE_MATCHERS) {
      matcher.pattern.lastIndex = 0;
      if (matcher.pattern.test(phrase) && !forbiddenElements.has(matcher.element)) {
        explicitElements.add(matcher.element);
        if (matcher.mech) mechanics.add(matcher.mech);
        const prev = requestedCounts.get(matcher.element) || 0;
        requestedCounts.set(matcher.element, Math.max(prev, Math.min(numVal, 16)));
      }
    }
  }

  // Enrich pairs so puzzles always work together cleanly
  if (explicitElements.has('key') || explicitElements.has('lockeddoor')) {
    if (!forbiddenElements.has('key') && !forbiddenElements.has('lockeddoor')) {
      explicitElements.add('key');
      explicitElements.add('lockeddoor');
      mechanics.add('key_door');
    }
  }
  if (explicitElements.has('switchblock') || explicitElements.has('bridgeblock')) {
    if (!forbiddenElements.has('switchblock') && !forbiddenElements.has('bridgeblock')) {
      explicitElements.add('switchblock');
      explicitElements.add('bridgeblock');
      mechanics.add('switch_bridge');
    }
  }

  // If user asked for "all the things" / "use everything", mark EVERY standard + seasonal element (except forbidden)!
  if (wantsUseEverything) {
    for (const el of [
      ...ALL_STANDARD_ELEMENTS,
      ...HALLOWEEN_SEASONAL_ELEMENTS,
      ...CHRISTMAS_SEASONAL_ELEMENTS,
      ...THANKSGIVING_SEASONAL_ELEMENTS,
    ]) {
      if (el === 'spawn' || el === 'flag' || el === 'coinvault') continue;
      if (!forbiddenElements.has(el)) {
        explicitElements.add(el);
        mechanics.add(el);
      }
    }
    if (!forbiddenElements.has('switchblock') && !forbiddenElements.has('bridgeblock')) {
      mechanics.add('switch_bridge');
    }
    if (!forbiddenElements.has('key') && !forbiddenElements.has('lockeddoor')) {
      mechanics.add('key_door');
    }
  }

  // Subtle theme enrichments when user didn't contradict them
  if (theme === 'Volcano' && !wantsNoLava) mechanics.add('lava');
  if (theme === 'Cyber') {
    if (!forbiddenElements.has('conveyor')) mechanics.add('conveyor');
    if (!wantsNoEnemies && !forbiddenElements.has('laserbeam')) mechanics.add('laserbeam');
  }
  if (theme === 'Cosmic') {
    if (!forbiddenElements.has('bumperorb')) mechanics.add('bumperorb');
    if (!forbiddenElements.has('starcoin')) mechanics.add('starcoin');
  }
  if (theme === 'Underground') {
    if (!forbiddenElements.has('crate')) mechanics.add('crate');
    if (!wantsNoFog) mechanics.add('fogzone');
  }

  const wantsCheckpoint = gameMode !== 'hardcore' && !wantsNoCheckpoints;

  return {
    theme,
    difficulty,
    gameMode,
    direction,
    length,
    wantsNoText,
    wantsNoEnemies,
    wantsNoSpikes,
    wantsNoLava,
    wantsNoWater,
    wantsNoSaws,
    wantsNoFalling,
    wantsNoBlackHoles,
    wantsNoFog,
    wantsCheckpoint,
    wantsUseEverything,
    mechanics,
    explicitElements,
    forbiddenElements,
    requestedCounts,
    keywords,
  };
}

export function buildProceduralCustomTheme(prompt: string, themeNameHint?: string) {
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
  } else if (/\b(sunset|golden|desert|sand|dune|amber|canyon)\b/.test(lower)) {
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
  } else if (/\b(storm|thunder|rain|cloud|sky|heaven|wind)\b/.test(lower)) {
    palette = {
      name: themeNameHint || 'Storm Citadel',
      description: 'High altitude storm clouds with crackling skyline.',
      skyTop: '#0f172a',
      skyMid: '#1e293b',
      skyBottom: '#475569',
      groundColor: '#334155',
      grassTopColor: '#7dd3fc',
      grassHighlight: '#e0f2fe',
      platformColor: '#475569',
      platformHighlight: '#93c5fd',
      accentColor: '#38bdf8',
      celestialType: 'aurora',
      celestialColor: '#bae6fd',
      silhouetteType: 'mountains',
      silhouetteColor: '#0f172a',
      particleType: 'rain',
      particleColor: '#7dd3fc',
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

export function buildProceduralCustomObjects(prompt: string, theme: string, rng: () => number) {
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
  const wantsEnemy = /\b(bad guy|bad guys|enemy|enemies|boss|monster|minion|guard|bot|slime|drone|guardian)\b/.test(
    lower
  );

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

  objects.push({
    id: 'ai_obj_2',
    name: 'Pulse Geyser',
    desc: 'High-energy launcher pad coded by Cubio.ai',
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

  objects.push({
    id: 'ai_obj_3',
    name: 'Prism Shard',
    desc: 'Collectible energy crystal coded by Cubio.ai',
    behavior: 'coin',
    width: 28,
    height: 28,
    svgCode: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><polygon points="32,4 54,28 32,60 10,28" fill="#facc15" stroke="#ffffff" stroke-width="3"/><polygon points="32,12 44,28 32,48 20,28" fill="#fef08a"/></svg>`,
  });

  if (rng() > 0.2) {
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

function buildTitleFromPrompt(
  prompt: string,
  intent: PromptIntent,
  model: TrainedCorpusModel
): string {
  const words = stripEmojisLocal(prompt)
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(
      (w) =>
        w.length >= 3 &&
        ![
          'make',
          'create',
          'build',
          'level',
          'map',
          'with',
          'that',
          'this',
          'from',
          'into',
          'want',
          'please',
          'game',
          'cubio',
          'uses',
          'using',
          'use',
        ].includes(w.toLowerCase())
    );

  const picked = words
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

  let candidate = intent.wantsUseEverything
    ? `${intent.theme} Grand Gauntlet`
    : picked.length >= 2
    ? picked.join(' ')
    : `${intent.theme} ${picked[0] || 'Course'}`;

  if (intent.direction === 'backwards' && !/reverse|back/i.test(candidate)) {
    candidate = `Reverse ${candidate}`;
  } else if (intent.direction === 'vertical' && !/tower|climb|sky/i.test(candidate)) {
    candidate = `${candidate} Tower`;
  }
  const safe = censorMapTitleForDisplay(candidate.slice(0, 48), `${intent.theme} Course`);
  if (model.stats.sampleMapTitles.some((t) => t.toLowerCase() === safe.toLowerCase())) {
    return `${safe} II`.slice(0, 48);
  }
  return safe;
}

export function getSolidTypeForTheme(
  theme: string,
  intent: PromptIntent
): { groundType: string; topType: string; platformType: string } {
  if (intent.explicitElements.has('ice') && !intent.forbiddenElements.has('ice')) {
    return { groundType: 'ice', topType: 'ice', platformType: 'platform' };
  }
  if (intent.explicitElements.has('slime') && !intent.forbiddenElements.has('slime')) {
    return { groundType: 'slime', topType: 'slime', platformType: 'platform' };
  }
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
    case 'Paper':
      return { groundType: 'brick', topType: 'wood', platformType: 'platform' };
    case 'Retro':
      return { groundType: 'brick', topType: 'brick', platformType: 'girder' };
    default:
      return { groundType: 'ground', topType: 'grass', platformType: 'platform' };
  }
}

function defaultDimsForType(elType: string): { width: number; height: number } {
  switch (elType) {
    case 'spawn':
    case 'spring':
    case 'spikeball':
    case 'starcoin':
    case 'switchblock':
    case 'scaleblock':
    case 'spike':
    case 'crate':
    case 'particleemitter':
    case 'dragonegg':
    case 'spawner':
    case 'trigger':
      return { width: 32, height: 32 };
    case 'coin':
    case 'pumpkin':
      return { width: 24, height: 24 };
    case 'key':
    case 'present':
    case 'pumpkinpie':
    case 'jackolantern':
      return { width: 26, height: 26 };
    case 'invisibilitytoken':
    case 'shieldorb':
      return { width: 28, height: 28 };
    case 'bumperorb':
    case 'dashring':
    case 'haybale':
      return { width: 36, height: 36 };
    case 'gravityflip':
      return { width: 36, height: 36 };
    case 'chaser':
    case 'hopper':
    case 'spider':
      return { width: 30, height: 30 };
    case 'flyer':
      return { width: 34, height: 26 };
    case 'shieldguard':
      return { width: 34, height: 34 };
    case 'turret':
      return { width: 32, height: 34 };
    case 'boss':
      return { width: 56, height: 56 };
    case 'checkpoint':
      return { width: 32, height: 60 };
    case 'flag':
      return { width: 40, height: 80 };
    case 'coinvault':
      return { width: 48, height: 64 };
    case 'portal':
      return { width: 36, height: 56 };
    case 'lockeddoor':
      return { width: 36, height: 64 };
    case 'chest':
      return { width: 36, height: 32 };
    case 'windfan':
      return { width: 40, height: 40 };
    case 'sawblade':
      return { width: 44, height: 44 };
    case 'blackhole':
      return { width: 48, height: 48 };
    case 'laserbeam':
      return { width: 24, height: 112 };
    case 'boostpad':
      return { width: 80, height: 18 };
    case 'bouncewall':
      return { width: 32, height: 96 };
    case 'trapdoor':
      return { width: 80, height: 18 };
    case 'gravitypipe':
      return { width: 128, height: 28 };
    case 'platform':
    case 'movingplatform':
    case 'fallingplatform':
    case 'cloudpad':
    case 'bridgeblock':
    case 'conveyor':
      return { width: 128, height: 24 };
    case 'crumble':
    case 'beatblock':
      return { width: 80, height: 32 };
    case 'water':
      return { width: 192, height: 96 };
    case 'lava':
      return { width: 192, height: 64 };
    case 'fogzone':
      return { width: 288, height: 224 };
    case 'tree':
      return { width: 80, height: 112 };
    case 'pinetree':
      return { width: 64, height: 112 };
    case 'bush':
      return { width: 64, height: 36 };
    case 'flower':
      return { width: 36, height: 32 };
    case 'rock':
      return { width: 48, height: 34 };
    case 'lantern':
      return { width: 32, height: 72 };
    case 'fence':
      return { width: 80, height: 36 };
    case 'signpost':
      return { width: 40, height: 48 };
    case 'pillar':
      return { width: 36, height: 128 };
    case 'arrow':
      return { width: 48, height: 48 };
    case 'text':
      return { width: 144, height: 40 };
    case 'snowman':
      return { width: 32, height: 48 };
    case 'christmastree':
      return { width: 40, height: 56 };
    case 'candycane':
      return { width: 24, height: 36 };
    case 'turkey':
      return { width: 36, height: 38 };
    case 'cornucopia':
      return { width: 40, height: 34 };
    case 'girder':
      return { width: 128, height: 24 };
    case 'scaffold':
      return { width: 128, height: 48 };
    default:
      return { width: 128, height: 96 };
  }
}

function buildElementPropsForType(
  elType: string,
  intent: PromptIntent,
  indexSeed: number
): Record<string, any> {
  const dir = intent.direction === 'backwards' ? 'left' : 'right';
  switch (elType) {
    case 'spike':
      return { spikeDir: 'up' };
    case 'movingplatform':
      return { moving: true, moveAxis: indexSeed % 2 === 1 ? 'vertical' : 'horizontal', moveRange: 96, moveSpeed: 2.2 };
    case 'fallingplatform':
      return { fallDelayMs: 260, respawnDelayMs: 3000 };
    case 'crumble':
      return { fallDelayMs: 420, respawnDelayMs: 3000 };
    case 'sawblade':
      return { moveAxis: 'horizontal', moveRange: 112, moveSpeed: 2.4 };
    case 'boostpad':
      return { boostDir: dir };
    case 'conveyor':
      return { boostDir: dir };
    case 'beatblock':
      return { beatColor: indexSeed % 2 === 0 ? 'red' : 'blue' };
    case 'windfan':
      return { windDir: 'up', windRange: 240, windStrength: 4.5 };
    case 'switchblock':
      return { switchColor: 'red' };
    case 'bridgeblock':
      return { switchColor: 'red', bridgeDefaultOpen: false };
    case 'scaleblock':
      return { scaleMode: indexSeed % 2 === 0 ? 'grow' : 'shrink' };
    case 'invisibilitytoken':
      return { invisDurationSec: 6 };
    case 'portal':
      return { portalChannel: 'A' };
    case 'gravityflip':
      return { flipDirection: 'toggle' };
    case 'gravitypipe':
      return { pipeEnemyLimit: 3, pipeCollapseMs: 1300, respawnDelayMs: 3500 };
    case 'trapdoor':
      return { trapDelayMs: 220, trapRecloseMs: 2000 };
    case 'crate':
      return { crateRespawn: true, crateColor: '#b45309' };
    case 'fogzone':
      return { fogIntensity: 0.84, fogLightRadius: 190, fogColor: '#020617' };
    case 'blackhole':
      return { blackHoleRadius: 160, blackHoleStrength: 380 };
    case 'chest':
      return { chestCoins: 15 };
    case 'boss':
      return { bossHp: 120, chaseSpeed: 2.2, patrolRange: 160, detectionRange: 420 };
    case 'turret':
      return { fireIntervalMs: 1800, detectionRange: 380 };
    case 'chaser':
    case 'hopper':
    case 'flyer':
    case 'shieldguard':
    case 'spikeball':
      return { chaseSpeed: intent.difficulty === 'Insane' ? 3.1 : 2.3, patrolRange: 120 };
    case 'spider':
      return { detectionRange: 320 };
    case 'spawner':
      return { spawnEnemyType: 'chaser', spawnerMode: 'max_duration', spawnerIntervalSec: 4, spawnerMaxCount: 3, spawnerDurationSec: 18 };
    case 'trigger':
      return { triggerShape: 'diamond', triggerEvent: 'on_touch_trigger', triggerOnce: true, triggerOutputs: [{ id: `out_${Date.now()}_${indexSeed}`, action: 'say', text: 'Keep going!' }] };
    case 'dragonegg':
      return { dragonHatchSec: 4, dragonBreath: 'fire' };
    case 'particleemitter':
      return {
        emitterKind: intent.theme === 'Volcano' ? 'embers' : intent.theme === 'Christmas' ? 'snow' : 'sparks',
        emitterDir: 'up',
        emitterRate: 14,
        emitterColor: intent.theme === 'Volcano' ? '#f97316' : '#38bdf8',
        emitterHiddenInPlay: true,
        behavior: 'decor',
      };
    case 'text':
      return { text: 'Advance!', color: '#38bdf8', fontSize: 20, rotation: 0, behavior: 'decor' };
    case 'arrow':
      return { color: '#38bdf8', rotation: intent.direction === 'backwards' ? 180 : 0, behavior: 'decor' };
    default:
      return {};
  }
}

/**
 * Pass 4 + Reachability Verifier:
 * - Purges ALL forbidden elements
 * - Verifies EVERY requested positive element & numeric count is actually placed & supported
 * - Ensures player spawn is safe, goal is present, and forward platforms are jump-reachable
 */
export function verifyAndEnforcePromptCompliance(
  elements: Array<Record<string, any>>,
  intent: PromptIntent,
  mat: { groundType: string; topType: string; platformType: string },
  stamp: number
): Array<Record<string, any>> {
  let seq = 1;
  const nextId = (prefix: string) => `${prefix}_${stamp}_${seq++}`;

  // 1. Negative constraint purge
  const filtered = elements.filter((el) => {
    if (!el || typeof el.type !== 'string') return false;
    if (intent.forbiddenElements.has(el.type)) return false;
    if (intent.wantsNoText && (el.type === 'text' || el.type === 'signpost')) return false;
    if (intent.wantsNoEnemies && ENEMY_TYPES_SET.has(el.type)) return false;
    if (intent.wantsNoSpikes && el.type === 'spike') return false;
    if (intent.wantsNoLava && el.type === 'lava') return false;
    if (intent.wantsNoWater && el.type === 'water') return false;
    if (intent.wantsNoSaws && el.type === 'sawblade') return false;
    if (intent.wantsNoFalling && (el.type === 'fallingplatform' || el.type === 'crumble')) return false;
    if (intent.wantsNoBlackHoles && el.type === 'blackhole') return false;
    if (intent.wantsNoFog && el.type === 'fogzone') return false;
    return true;
  });

  // Sort standable surfaces left to right (excluding immediate spawn zone)
  const spawnEl = filtered.find((e) => e.type === 'spawn');
  const getCandidateSurfaces = () => {
    const rawSurfaces = filtered
      .filter((e) => STANDABLE_SURFACE_SET.has(e.type) && Number(e.width || 0) >= 64)
      .sort((a, b) => Number(a.x || 0) - Number(b.x || 0));

    const safeFromSpawn = rawSurfaces.filter((s) => {
      if (!spawnEl) return true;
      const sx = Number(spawnEl.x) + 16;
      const sy = Number(spawnEl.y) + 16;
      const cx = Number(s.x) + Number(s.width) * 0.5;
      const cy = Number(s.y);
      return Math.hypot(cx - sx, cy - sy) > 128;
    });
    return safeFromSpawn.length > 0 ? safeFromSpawn : rawSurfaces;
  };

  // Track occupied slots so many elements in "use everything" spread cleanly without stacking
  const occupiedSpots: Array<{ x: number; y: number }> = filtered.map((e) => ({
    x: Number(e.x || 0) + Number(e.width || 32) * 0.5,
    y: Number(e.y || 0) + Number(e.height || 32) * 0.5,
  }));

  const isSpotCrowded = (cx: number, cy: number, minDist = 36) =>
    occupiedSpots.some((p) => Math.abs(p.x - cx) < minDist && Math.abs(p.y - cy) < minDist);

  const registerSpot = (x: number, y: number, w: number, h: number) => {
    occupiedSpots.push({ x: x + w * 0.5, y: y + h * 0.5 });
  };

  const placeOnSafeSurface = (
    elType: string,
    surfaceIndexHint: number,
    extra: Record<string, any> = {}
  ) => {
    const surfaces = getCandidateSurfaces();
    if (surfaces.length === 0) return;
    const surf = surfaces[Math.abs(surfaceIndexHint) % surfaces.length];
    const dims = defaultDimsForType(elType);
    const props = buildElementPropsForType(elType, intent, surfaceIndexHint);

    // Terrain / zone blocks need thoughtful placement rather than overlapping ground floor
    if (
      elType === 'platform' ||
      elType === 'movingplatform' ||
      elType === 'fallingplatform' ||
      elType === 'cloudpad' ||
      elType === 'beatblock' ||
      elType === 'conveyor' ||
      elType === 'bridgeblock' ||
      elType === 'crumble' ||
      elType === 'gravitypipe' ||
      elType === 'trapdoor'
    ) {
      const altOffset = (surfaceIndexHint % 3) * 16;
      const px = snap16(surf.x + Math.max(8, surf.width * 0.5 - dims.width * 0.5) + (surfaceIndexHint % 2 === 0 ? -16 : 16));
      const py = snap16(surf.y - 96 - altOffset);
      registerSpot(px, py, dims.width, dims.height);
      filtered.push({
        id: nextId('ai_req'),
        type: elType,
        x: px,
        y: py,
        width: dims.width,
        height: dims.height,
        ...props,
        ...extra,
      });
      return;
    }

    if (elType === 'water') {
      const wx = snap16(surf.x + surf.width + 16);
      filtered.push({
        id: nextId('ai_req_wfloor'),
        type: mat.groundType,
        x: wx,
        y: snap16(surf.y + 80),
        width: dims.width,
        height: 48,
      });
      filtered.push({
        id: nextId('ai_req'),
        type: 'water',
        x: wx,
        y: snap16(surf.y - 16),
        width: dims.width,
        height: 96,
      });
      filtered.push({
        id: nextId('ai_req_wdock'),
        type: mat.platformType,
        x: wx + dims.width - 72,
        y: snap16(surf.y),
        width: 72,
        height: 24,
      });
      return;
    }

    if (elType === 'lava') {
      filtered.push({
        id: nextId('ai_req'),
        type: 'lava',
        x: snap16(surf.x - 16),
        y: snap16(surf.y + 48),
        width: Math.max(160, Number(surf.width || 192)),
        height: 64,
      });
      return;
    }

    if (elType === 'fogzone') {
      filtered.push({
        id: nextId('ai_req'),
        type: 'fogzone',
        x: snap16(surf.x - 32),
        y: snap16(surf.y - 192),
        width: 288,
        height: 224,
        ...props,
      });
      return;
    }

    if (
      elType === 'flyer' ||
      elType === 'blackhole' ||
      elType === 'dashring' ||
      elType === 'bumperorb' ||
      elType === 'sawblade'
    ) {
      const fx = snap16(
        surf.x + surf.width * 0.5 - dims.width * 0.5 + ((surfaceIndexHint % 3) - 1) * 40
      );
      const fy = snap16(
        surf.y - (elType === 'blackhole' ? 144 : elType === 'sawblade' ? 80 : 104)
      );
      registerSpot(fx, fy, dims.width, dims.height);
      filtered.push({
        id: nextId('ai_req'),
        type: elType,
        x: fx,
        y: fy,
        width: dims.width,
        height: dims.height,
        ...props,
        ...extra,
      });
      return;
    }

    if (elType === 'portal') {
      const sA = surfaces[0];
      const sB = surfaces[surfaces.length - 1];
      filtered.push({
        id: nextId('ai_req_pA'),
        type: 'portal',
        x: snap16(sA.x + 32),
        y: sA.y - 56,
        width: 36,
        height: 56,
        portalChannel: 'A',
      });
      if (sB !== sA) {
        filtered.push({
          id: nextId('ai_req_pB'),
          type: 'portal',
          x: snap16(sB.x + Math.max(32, sB.width - 72)),
          y: sB.y - 56,
          width: 36,
          height: 56,
          portalChannel: 'A',
        });
      }
      return;
    }

    if (elType === 'spring') {
      const spX = snap16(surf.x + Math.min(Math.max(16, surf.width * 0.28), surf.width - 48));
      registerSpot(spX, surf.y - 32, 32, 32);
      filtered.push({
        id: nextId('ai_req_sp'),
        type: 'spring',
        x: spX,
        y: surf.y - 32,
        width: 32,
        height: 32,
      });
      filtered.push({
        id: nextId('ai_req_sp_shelf'),
        type: mat.platformType,
        x: snap16(spX + 32),
        y: snap16(surf.y - 144),
        width: 144,
        height: 24,
      });
      filtered.push({
        id: nextId('ai_req_sp_coin'),
        type: 'coin',
        x: snap16(spX + 80),
        y: snap16(surf.y - 184),
        width: 24,
        height: 24,
      });
      return;
    }

    // 5 horizontal slots + anti-overlap step so "use everything" distributes cleanly across surfaces
    const offsetSlots = [0.14, 0.34, 0.52, 0.7, 0.86];
    let elX = snap16(surf.x + surf.width * offsetSlots[surfaceIndexHint % offsetSlots.length] - dims.width * 0.5);
    let elevationLift =
      elType === 'coin' ||
      elType === 'starcoin' ||
      elType === 'invisibilitytoken' ||
      elType === 'shieldorb' ||
      elType === 'scaleblock'
        ? 44
        : dims.height;

    for (let attempt = 0; attempt < offsetSlots.length; attempt++) {
      const slotFrac = offsetSlots[(surfaceIndexHint + attempt) % offsetSlots.length];
      const candX = snap16(
        clampNum(
          surf.x + surf.width * slotFrac - dims.width * 0.5,
          surf.x + 8,
          Math.max(surf.x + 8, surf.x + surf.width - dims.width - 8)
        )
      );
      const candY = snap16(surf.y - elevationLift);
      if (!isSpotCrowded(candX + dims.width * 0.5, candY + dims.height * 0.5, 34)) {
        elX = candX;
        break;
      }
      if (attempt === offsetSlots.length - 1) {
        elX = candX;
        if (elType === 'coin' || elType === 'starcoin' || elType === 'arrow' || elType === 'text') {
          elevationLift += 48;
        }
      }
    }

    const finalY = snap16(surf.y - elevationLift);
    registerSpot(elX, finalY, dims.width, dims.height);
    filtered.push({
      id: nextId('ai_req'),
      type: elType,
      x: elX,
      y: finalY,
      width: dims.width,
      height: dims.height,
      ...props,
      ...extra,
    });
  };

  // 2. Enforce EVERY explicit positive element & requested count
  const existingCounts = new Map<string, number>();
  for (const el of filtered) {
    existingCounts.set(el.type, (existingCounts.get(el.type) || 0) + 1);
  }

  let placementIdx = 0;
  for (const reqEl of intent.explicitElements) {
    if (intent.forbiddenElements.has(reqEl)) continue;
    // Starcoin rule: Cubio requires 3 starcoins when starcoins are present unless user explicitly gave a different count
    const defaultMin = reqEl === 'portal' ? 2 : reqEl === 'starcoin' ? 3 : 1;
    const minWanted = Math.max(1, intent.requestedCounts.get(reqEl) || defaultMin);
    const have = existingCounts.get(reqEl) || 0;
    const missing = minWanted - have;
    if (missing <= 0) continue;

    if (reqEl === 'portal') {
      placeOnSafeSurface('portal', placementIdx++);
      existingCounts.set('portal', (existingCounts.get('portal') || 0) + 2);
      continue;
    }

    for (let k = 0; k < missing; k++) {
      const extraProps: Record<string, any> =
        reqEl === 'starcoin' ? { starIndex: Math.min(3, have + k + 1) } : {};
      placeOnSafeSurface(reqEl, placementIdx++, extraProps);
      existingCounts.set(reqEl, (existingCounts.get(reqEl) || 0) + 1);
    }
  }

  // Ensure paired mechanics stay paired if one half exists
  const hasKey = filtered.some((e) => e.type === 'key');
  const hasDoor = filtered.some((e) => e.type === 'lockeddoor');
  if (hasDoor && !hasKey && !intent.forbiddenElements.has('key')) {
    placeOnSafeSurface('key', 0, { keyColor: 'gold' });
  } else if (hasKey && !hasDoor && !intent.forbiddenElements.has('lockeddoor')) {
    placeOnSafeSurface('lockeddoor', Math.max(1, getCandidateSurfaces().length - 1), {
      keyColor: 'gold',
    });
  }

  const hasSwitch = filtered.some((e) => e.type === 'switchblock');
  const hasBridge = filtered.some((e) => e.type === 'bridgeblock');
  if (hasBridge && !hasSwitch && !intent.forbiddenElements.has('switchblock')) {
    placeOnSafeSurface('switchblock', 0, { switchColor: 'red' });
  } else if (hasSwitch && !hasBridge && !intent.forbiddenElements.has('bridgeblock')) {
    placeOnSafeSurface('bridgeblock', 1, { switchColor: 'red', bridgeDefaultOpen: false });
  }

  // 3. Verify jump reachability between consecutive horizontal main-path surfaces (forward mode)
  if (intent.direction !== 'vertical') {
    const mainFloors = filtered
      .filter(
        (e) =>
          STANDABLE_SURFACE_SET.has(e.type) &&
          Number(e.width || 0) >= 64 &&
          Number(e.y || 0) >= 80 &&
          Number(e.y || 0) <= 680
      )
      .sort((a, b) => Number(a.x) - Number(b.x));

    for (let i = 0; i < mainFloors.length - 1; i++) {
      const a = mainFloors[i];
      const b = mainFloors[i + 1];
      const gapX = Number(b.x) - (Number(a.x) + Number(a.width));
      const rise = Number(a.y) - Number(b.y); // positive if b is higher
      if (gapX > 152 || rise > 110) {
        // Check if already bridged by a portal, spring, or dashring nearby
        const bridged = filtered.some(
          (m) =>
            (m.type === 'spring' || m.type === 'windfan' || m.type === 'dashring' || m.type === 'portal') &&
            Number(m.x) >= Number(a.x) - 32 &&
            Number(m.x) <= Number(b.x) + 32
        );
        if (!bridged && gapX > 48 && gapX < 900) {
          const steps = Math.max(1, Math.ceil(gapX / 176));
          for (let s = 1; s <= steps; s++) {
            const t = s / (steps + 1);
            const px = snap16(Number(a.x) + Number(a.width) + gapX * t - 48);
            const py = snap16(Number(a.y) + (Number(b.y) - Number(a.y)) * t);
            filtered.push({
              id: nextId('ai_bridge_step'),
              type: mat.platformType,
              x: px,
              y: py,
              width: 96,
              height: 24,
            });
          }
          if (rise > 110) {
            filtered.push({
              id: nextId('ai_climb_spring'),
              type: 'spring',
              x: snap16(Number(a.x) + Number(a.width) - 48),
              y: Number(a.y) - 32,
              width: 32,
              height: 32,
            });
          }
        }
      }
    }
  }

  return filtered;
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
  const elements: Array<Record<string, any>> = (
    Array.isArray(existingMap.elements) ? existingMap.elements : []
  ).map((e: any) => ({ ...e }));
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

  // Filter removals requested by user
  const workingEls = elements.filter((e) => {
    if (intent.forbiddenElements.has(e.type)) return false;
    if (intent.wantsNoText && (e.type === 'text' || e.type === 'signpost')) return false;
    if (intent.wantsNoEnemies && ENEMY_TYPES_SET.has(e.type)) return false;
    if (intent.wantsNoSpikes && e.type === 'spike') return false;
    if (intent.wantsNoLava && e.type === 'lava') return false;
    if (intent.wantsNoWater && e.type === 'water') return false;
    if (intent.wantsNoSaws && e.type === 'sawblade') return false;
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

  const spawn = workingEls.find((e) => e.type === 'spawn');
  const candidateSolids = solids.filter((s) => {
    if (!spawn) return true;
    return Math.abs(s.x + s.width / 2 - (spawn.x + 16)) > 120;
  });

  const addOnSolid = (
    solid: any,
    type: string,
    w: number,
    h: number,
    extra: Record<string, any> = {},
    idx = 0
  ) => {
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

  const mat = getSolidTypeForTheme(intent.theme, intent);
  const verifiedElements = verifyAndEnforcePromptCompliance(workingEls, intent, mat, stamp);

  const nextDesc = stripEmojisLocal(
    existingMap.description ||
      `Updated with Cubio.ai (${model.stats.totalMapsCount} maps trained)`
  ).slice(0, 200);

  return {
    title: stripEmojisLocal(
      String(existingMap.title || buildTitleFromPrompt(prompt, intent, model))
    ).slice(0, 48),
    description: nextDesc,
    theme:
      customTheme?.name ||
      (intent.theme !== 'Grassland' || requestedCustomThemeName
        ? intent.theme
        : existingMap.theme || intent.theme),
    ...(customTheme ? { customTheme } : {}),
    ...(customColors.length > 0 ? { customColors } : {}),
    difficulty: intent.difficulty || existingMap.difficulty || 'Normal',
    gameMode: intent.gameMode || existingMap.gameMode || 'classic',
    ...(intent.gameMode === 'speed_trial'
      ? { timeLimitSec: Number(existingMap.timeLimitSec || 55) }
      : {}),
    elements: verifiedElements,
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
    requestedTheme = '',
    requestedDifficulty = '',
    requestedGameMode = '',
    selectedAddons = [],
    model,
    allowCustomProps = false,
    allowCustomTheme = false,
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
      ? 80
      : intent.difficulty === 'Hard'
      ? 96
      : 112;

  const explicitMechanicCount = Math.max(intent.explicitElements.size, intent.mechanics.size);
  const sectionCount = intent.wantsUseEverything
    ? 12
    : intent.length === 'short'
    ? Math.max(4, Math.min(6, Math.ceil(explicitMechanicCount * 0.7) + 3))
    : intent.length === 'long'
    ? Math.max(9, Math.min(13, Math.ceil(explicitMechanicCount * 0.8) + 6))
    : Math.max(6, Math.min(10, Math.max(Math.round(model.stats.avgSpanPx / 250) || 6, explicitMechanicCount + 3)));

  // Build ordered queue of dedicated mechanic showcases so EVERY requested feature gets its own playable section
  const plannedMechanics: string[] = [];
  const priorityOrder = [
    'spring',
    'portal',
    'switch_bridge',
    'key_door',
    'gravityflip',
    'crate',
    'water',
    'boostpad',
    'bouncewall',
    'dashring',
    'cloudpad',
    'bumperorb',
    'windfan',
    'scaleblock',
    'invisibilitytoken',
    'shieldorb',
    'movingplatform',
    'fallingplatform',
    'crumble',
    'beatblock',
    'conveyor',
    'gravitypipe',
    'trapdoor',
    'sawblade',
    'laserbeam',
    'blackhole',
    'fogzone',
    'turret',
    'shieldguard',
    'spider',
    'flyer',
    'hopper',
    'spikeball',
    'chaser',
    'spawner',
    'dragonegg',
    'chest',
    'starcoin',
  ];
  for (const m of priorityOrder) {
    if (intent.mechanics.has(m)) {
      plannedMechanics.push(m);
    }
  }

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
      const decor = (addon.elements || []).find(
        (e) => e.behavior === 'decor' || e.behavior === 'coin'
      );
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
    if (
      (intent.explicitElements.has('particleemitter') || sectionIdx === 1) &&
      !intent.forbiddenElements.has('particleemitter')
    ) {
      add({
        type: 'particleemitter',
        x: snap16(bx + bw / 2 - 16),
        y: by - 48,
        width: 32,
        height: 32,
        emitterKind:
          intent.theme === 'Volcano'
            ? 'embers'
            : intent.theme === 'Christmas'
            ? 'snow'
            : 'sparks',
        emitterDir: 'up',
        emitterRate: 12,
        emitterColor: intent.theme === 'Volcano' ? '#f97316' : '#38bdf8',
        emitterHiddenInPlay: true,
        behavior: 'decor',
      });
    }
  };

  if (intent.direction === 'vertical') {
    // Vertical Tower Layout (Bottom-to-Top)
    add({ type: mat.topType, x: 64, y: 448, width: 320, height: 144 });
    add({ type: 'spawn', x: 112, y: 416, width: 32, height: 32 });
    add({ type: 'spring', x: 304, y: 416, width: 32, height: 32 });

    let curY = 448;
    for (let i = 0; i < sectionCount; i++) {
      const goRight = i % 2 === 0;
      const stepUp = i % 2 === 0 ? 128 : 80;
      curY -= stepUp;
      const platX = goRight ? 256 : 64;
      const platW = 192;
      add({
        type:
          i % 3 === 1 && intent.mechanics.has('movingplatform')
            ? 'movingplatform'
            : mat.platformType,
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

      if (i % 2 === 0 || intent.mechanics.has('spring')) {
        add({ type: 'spring', x: platX + platW - 48, y: curY - 32, width: 32, height: 32 });
      }
      if (intent.wantsCheckpoint && i === Math.floor(sectionCount / 2)) {
        add({ type: 'checkpoint', x: platX + 80, y: curY - 60, width: 32, height: 60 });
      }
      if (
        !intent.wantsNoEnemies &&
        i > 0 &&
        i < sectionCount - 1 &&
        (intent.mechanics.has('flyer') || rng() > 0.55)
      ) {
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
    // Horizontal / Backwards / Multi-Archetype Architectural Course (PaperWhite + Retro Grammar)
    type LayoutArchetype =
      | 'classic_flow'
      | 'dual_path_sky'
      | 'stepping_stairs'
      | 'arena_gauntlet'
      | 'agile_skyline';

    const pLow = prompt.toLowerCase();
    let archetype: LayoutArchetype = 'classic_flow';
    if (/\b(dual|two path|two route|split|upper|secret|sky|cloud|retro)\b/.test(pLow)) {
      archetype = 'dual_path_sky';
    } else if (/\b(stair|step|stairs|climb|bridge|paper|paperwhite|ledge|cliff)\b/.test(pLow)) {
      archetype = 'stepping_stairs';
    } else if (/\b(fortress|castle|gauntlet|boss|arena|dungeon|cave|underground|hard)\b/.test(pLow)) {
      archetype = 'arena_gauntlet';
    } else if (/\b(speed|fast|dash|agile|wind|skyway|fly|rush)\b/.test(pLow)) {
      archetype = 'agile_skyline';
    } else {
      const choices: LayoutArchetype[] = [
        'classic_flow',
        'dual_path_sky',
        'stepping_stairs',
        'arena_gauntlet',
        'agile_skyline',
      ];
      archetype = choices[Math.floor(rng() * choices.length)];
    }

    const dir = intent.direction === 'backwards' ? -1 : 1;
    let curX = dir === 1 ? 32 : 2400;
    let curY = archetype === 'agile_skyline' ? 416 : 448;

    const startW = archetype === 'dual_path_sky' ? 256 : 288;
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
    let mechCursor = 0;

    for (let s = 1; s <= sectionCount; s++) {
      const gap = gapBase + (rng() > 0.65 ? 16 : 0);
      curX += dir * gap;

      // Coin arc over jump gap
      add({
        type: 'coin',
        x: snap16(curX - dir * Math.round(gap / 2) - 12),
        y: curY - 64,
        width: 24,
        height: 24,
      });

      const scheduledMech =
        mechCursor < plannedMechanics.length ? plannedMechanics[mechCursor++] : null;

      // Dedicated Spring High-Rise Launch Section
      if (scheduledMech === 'spring') {
        const lowW = 192;
        const highW = 208;
        const lowBx = dir === 1 ? curX : curX - lowW;
        add({ type: mat.topType, x: lowBx, y: curY, width: lowW, height: 160 });
        const springX = dir === 1 ? lowBx + lowW - 64 : lowBx + 32;
        add({ type: 'spring', x: springX, y: curY - 32, width: 32, height: 32 });
        const highY = clampNum(curY - 144, 128, 400);
        add({
          type: 'coin',
          x: snap16(springX + dir * 24),
          y: snap16(curY - 112),
          width: 24,
          height: 24,
        });

        const highBx = dir === 1 ? lowBx + lowW + 48 : lowBx - 48 - highW;
        add({ type: mat.topType, x: highBx, y: highY, width: highW, height: 160 });
        add({
          type: 'coin',
          x: snap16(highBx + highW / 2 - 12),
          y: highY - 44,
          width: 24,
          height: 24,
        });
        curY = highY;
        curX = dir === 1 ? highBx + highW : highBx;
        continue;
      }

      // Dedicated Gravity Flip Ceiling Inversion Section
      if (scheduledMech === 'gravityflip') {
        const segW = 320;
        const bx = dir === 1 ? curX : curX - segW;
        add({ type: mat.topType, x: bx, y: curY, width: 144, height: 160 });
        add({
          type: 'gravityflip',
          x: snap16(bx + 80),
          y: curY - 36,
          width: 36,
          height: 36,
          flipDirection: 'up',
        });
        const ceilY = clampNum(curY - 208, 64, 240);
        add({ type: mat.topType, x: bx + 64, y: ceilY, width: 256, height: 32 });
        add({ type: 'coin', x: bx + 160, y: ceilY + 48, width: 24, height: 24 });
        const returnX = bx + 256;
        add({
          type: 'gravityflip',
          x: returnX,
          y: ceilY + 32,
          width: 36,
          height: 36,
          flipDirection: 'down',
        });
        add({ type: mat.topType, x: bx + 208, y: curY, width: 144, height: 160 });
        curX = dir === 1 ? bx + 352 : bx;
        continue;
      }

      // Dedicated Switch + Bridge Puzzle Section
      if (scheduledMech === 'switch_bridge') {
        const bx = dir === 1 ? curX : curX - 352;
        add({ type: mat.topType, x: bx, y: curY, width: 144, height: 160 });
        add({
          type: 'switchblock',
          x: snap16(bx + 64),
          y: curY - 32,
          width: 32,
          height: 32,
          switchColor: 'red',
        });
        add({
          type: 'bridgeblock',
          x: snap16(bx + 144),
          y: curY,
          width: 144,
          height: 24,
          switchColor: 'red',
          bridgeDefaultOpen: false,
        });
        add({ type: mat.topType, x: snap16(bx + 288), y: curY, width: 128, height: 160 });
        curX = dir === 1 ? bx + 416 : bx;
        continue;
      }

      // Dedicated Portal Warp Chamber Section
      if (scheduledMech === 'portal') {
        const bx = dir === 1 ? curX : curX - 240;
        add({ type: mat.topType, x: bx, y: curY, width: 224, height: 160 });
        add({
          type: 'portal',
          x: snap16(bx + (dir === 1 ? 144 : 40)),
          y: curY - 56,
          width: 36,
          height: 56,
          portalChannel: 'A',
        });
        const warpY = clampNum(curY - 128, 160, 448);
        const destBx = dir === 1 ? bx + 320 : bx - 320;
        add({ type: mat.topType, x: destBx, y: warpY, width: 224, height: 160 });
        add({
          type: 'portal',
          x: snap16(destBx + (dir === 1 ? 32 : 152)),
          y: warpY - 56,
          width: 36,
          height: 56,
          portalChannel: 'A',
        });
        add({ type: 'coin', x: snap16(destBx + 112), y: warpY - 44, width: 24, height: 24 });
        curY = warpY;
        curX = dir === 1 ? destBx + 224 : destBx;
        continue;
      }

      // Dedicated Swim Basin Section
      if (scheduledMech === 'water') {
        const bx = dir === 1 ? curX : curX - 256;
        add({ type: mat.groundType, x: bx, y: curY + 80, width: 256, height: 80 });
        add({ type: 'water', x: bx, y: curY - 16, width: 256, height: 96 });
        add({ type: mat.platformType, x: bx + (dir === 1 ? 176 : 0), y: curY, width: 80, height: 24 });
        add({ type: 'coin', x: snap16(bx + 116), y: curY + 16, width: 24, height: 24 });
        curX = dir === 1 ? bx + 256 : bx;
        continue;
      }

      // Archetype Set-Piece Synthesis when no specific structural mechanic overrides this slot
      if (!scheduledMech && dir === 1) {
        const isCheckpointSlot = intent.wantsCheckpoint && s === Math.floor(sectionCount / 2);

        if (archetype === 'stepping_stairs' && !isCheckpointSlot && s % 2 === 1) {
          // PaperWhite Rising / Falling Coin Stairs + Landing Ridge
          const stepUp = s % 4 === 1 ? -48 : 32;
          const y1 = clampNum(curY + stepUp, 176, 496);
          const y2 = clampNum(y1 + stepUp, 160, 496);
          add({ type: mat.platformType, x: curX, y: y1, width: 112, height: 22 });
          add({ type: 'coin', x: snap16(curX + 44), y: y1 - 40, width: 24, height: 24 });
          add({ type: mat.platformType, x: curX + 160, y: y2, width: 112, height: 22 });
          add({ type: 'coin', x: snap16(curX + 204), y: y2 - 40, width: 24, height: 24 });
          const landY = clampNum(y2 + 32, 176, 496);
          add({ type: mat.topType, x: curX + 320, y: landY, width: 176, height: 180 });
          curY = landY;
          curX += 496;
          continue;
        }

        if (archetype === 'dual_path_sky' && !isCheckpointSlot && s % 2 === 1) {
          // Retro Dual-Route: Main lower floor + Optional high platform route with reward
          const lowW = 304;
          const bx = curX;
          add({ type: mat.topType, x: bx, y: curY, width: lowW, height: 160 });
          const hiY = clampNum(curY - 88, 128, 400);
          add({ type: mat.platformType, x: bx + 64, y: hiY, width: 128, height: 22 });
          if (!intent.forbiddenElements.has('starcoin') && starCoinPlaced < 3 && s === 1) {
            starCoinPlaced++;
            add({ type: 'starcoin', x: snap16(bx + 112), y: hiY - 40, width: 32, height: 32, starIndex: starCoinPlaced });
          } else {
            add({ type: 'coin', x: snap16(bx + 116), y: hiY - 40, width: 24, height: 24 });
          }
          if (!intent.wantsNoEnemies && !intent.forbiddenElements.has('chaser')) {
            add({
              type: 'chaser',
              x: snap16(bx + 192),
              y: curY - 30,
              width: 30,
              height: 30,
              patrolRange: 100,
              chaseSpeed: intent.difficulty === 'Insane' ? 3.0 : 2.1,
            });
          } else {
            add({ type: 'coin', x: snap16(bx + 192), y: curY - 40, width: 24, height: 24 });
          }
          curX += lowW;
          continue;
        }

        if (archetype === 'arena_gauntlet' && !isCheckpointSlot && s % 2 === 0) {
          // Fortified Arena Deck with Overhead Roof + Timed Obstacle
          const deckW = 288;
          const bx = curX;
          add({ type: mat.topType, x: bx, y: curY, width: deckW, height: 160 });
          add({ type: mat.groundType, x: bx + 48, y: curY - 128, width: 192, height: 32 });
          if (!intent.wantsNoSpikes && !intent.forbiddenElements.has('spike')) {
            add({ type: 'spike', x: snap16(bx + 128), y: curY - 24, width: 32, height: 24, spikeDir: 'up' });
          }
          add({ type: 'coin', x: snap16(bx + 80), y: curY - 48, width: 24, height: 24 });
          add({ type: 'coin', x: snap16(bx + 184), y: curY - 48, width: 24, height: 24 });
          curX += deckW;
          continue;
        }

        if (archetype === 'agile_skyline' && !isCheckpointSlot && s % 2 === 1) {
          // Skyway Aerial Stepping Pads (Cloud / Moving / Bounce / Crumble)
          const midType =
            !intent.forbiddenElements.has('cloudpad') && s % 4 === 1
              ? 'cloudpad'
              : !intent.forbiddenElements.has('crumble')
              ? 'crumble'
              : mat.platformType;
          const y1 = clampNum(curY - 48, 160, 480);
          const y2 = clampNum(curY - 16, 160, 480);
          add({ type: midType, x: curX, y: y1, width: 96, height: 22 });
          add({ type: 'coin', x: snap16(curX + 36), y: y1 - 44, width: 24, height: 24 });
          add({ type: mat.platformType, x: curX + 144, y: y2, width: 112, height: 22 });
          add({ type: 'coin', x: snap16(curX + 188), y: y2 - 44, width: 24, height: 24 });
          curY = y2;
          curX += 256;
          continue;
        }
      }

      // Elevation adjustment for standard section
      const dy = rng() > 0.5 ? -32 : rng() > 0.45 ? 32 : 0;
      curY = clampNum(snap16(curY + dy), 160, 512);

      // Consider learned corpus motif only in forward mode when no explicit structural mechanic overrides this slot
      const motif =
        !scheduledMech &&
        dir === 1 &&
        matchingMotifs.length > 0 &&
        s % 3 === 2
          ? matchingMotifs[Math.floor(rng() * Math.min(matchingMotifs.length, 16))]
          : null;

      if (motif && motif.spanPx >= 192 && motif.spanPx <= 480) {
        for (const mel of motif.elements) {
          if (intent.forbiddenElements.has(mel.type)) continue;
          if (intent.wantsNoSpikes && mel.type === 'spike') continue;
          if (intent.wantsNoEnemies && ENEMY_TYPES_SET.has(mel.type)) continue;
          const mappedType =
            mel.type === 'grass' || mel.type === 'ground'
              ? mat.topType
              : mel.type === 'platform'
              ? mat.platformType
              : mel.type;
          const copy: Record<string, any> = {
            ...mel,
            type: mappedType,
            x: snap16(curX + Number(mel.dx || 0)),
            y: clampNum(snap16(curY + Number(mel.dy || 0)), -400, 640),
          };
          delete copy.dx;
          delete copy.dy;
          add(copy);
        }
        curX += motif.spanPx;
        continue;
      }

      const blockW = intent.difficulty === 'Easy' ? 256 : 240;
      const bx = dir === 1 ? curX : curX - blockW;

      if (intent.mechanics.has('lava') && !intent.wantsNoLava && s % 2 === 0) {
        add({ type: 'lava', x: bx - 48, y: curY + 48, width: blockW + 96, height: 80 });
      }

      const surfaceTypesFromScheduled: Record<string, string> = {
        movingplatform: 'movingplatform',
        fallingplatform: 'fallingplatform',
        crumble: 'crumble',
        beatblock: 'beatblock',
        conveyor: 'conveyor',
        cloudpad: 'cloudpad',
      };
      const blockType =
        (scheduledMech && surfaceTypesFromScheduled[scheduledMech]) || mat.topType;

      const isThin = [
        'movingplatform',
        'fallingplatform',
        'platform',
        'scaffold',
        'conveyor',
        'girder',
        'cloudpad',
      ].includes(blockType);

      add({
        type: blockType,
        x: bx,
        y: curY,
        width: blockW,
        height: isThin ? 24 : 160,
        ...(blockType === 'movingplatform'
          ? { moving: true, moveAxis: 'horizontal', moveRange: 96, moveSpeed: 2.2 }
          : {}),
        ...(blockType === 'conveyor' ? { boostDir: dir === 1 ? 'right' : 'left' } : {}),
        ...(blockType === 'beatblock' ? { beatColor: s % 2 === 0 ? 'blue' : 'red' } : {}),
      });

      if (intent.wantsCheckpoint && s === Math.floor(sectionCount / 2)) {
        add({ type: 'checkpoint', x: snap16(bx + 32), y: curY - 60, width: 32, height: 60 });
      }

      add({
        type: 'coin',
        x: snap16(bx + blockW / 2 - 12),
        y: curY - 44,
        width: 24,
        height: 24,
      });

      // Place scheduled mechanic on this section cleanly
      if (scheduledMech === 'key_door') {
        add({ type: 'key', x: snap16(bx + 32), y: curY - 80, width: 26, height: 26, keyColor: 'gold' });
        add({
          type: 'lockeddoor',
          x: snap16(bx + blockW - 56),
          y: curY - 64,
          width: 36,
          height: 64,
          keyColor: 'gold',
        });
      } else if (scheduledMech === 'crate') {
        add({
          type: 'crate',
          x: snap16(bx + 72),
          y: curY - 32,
          width: 32,
          height: 32,
          crateRespawn: true,
          crateColor: '#b45309',
        });
      } else if (scheduledMech === 'boostpad') {
        add({
          type: 'boostpad',
          x: snap16(bx + blockW / 2 - 40),
          y: curY - 18,
          width: 80,
          height: 18,
          boostDir: dir === 1 ? 'right' : 'left',
        });
      } else if (scheduledMech === 'bouncewall') {
        add({
          type: 'bouncewall',
          x: snap16(bx + blockW - 36),
          y: curY - 96,
          width: 32,
          height: 96,
        });
      } else if (scheduledMech === 'dashring') {
        add({
          type: 'dashring',
          x: snap16(bx + blockW + Math.round(gap / 2) - 18),
          y: curY - 96,
          width: 36,
          height: 36,
        });
      } else if (scheduledMech === 'bumperorb') {
        add({
          type: 'bumperorb',
          x: snap16(bx + blockW / 2 - 18),
          y: curY - 96,
          width: 36,
          height: 36,
        });
      } else if (scheduledMech === 'windfan') {
        add({
          type: 'windfan',
          x: snap16(bx + blockW / 2 - 20),
          y: curY - 40,
          width: 40,
          height: 40,
          windDir: 'up',
          windRange: 240,
          windStrength: 4.5,
        });
      } else if (scheduledMech === 'scaleblock') {
        add({
          type: 'scaleblock',
          x: snap16(bx + 80),
          y: curY - 40,
          width: 32,
          height: 32,
          scaleMode: 'grow',
        });
      } else if (scheduledMech === 'invisibilitytoken') {
        add({
          type: 'invisibilitytoken',
          x: snap16(bx + 80),
          y: curY - 40,
          width: 28,
          height: 28,
          invisDurationSec: 6,
        });
      } else if (scheduledMech === 'shieldorb') {
        add({
          type: 'shieldorb',
          x: snap16(bx + 80),
          y: curY - 40,
          width: 28,
          height: 28,
        });
      } else if (scheduledMech === 'gravitypipe') {
        add({
          type: 'gravitypipe',
          x: snap16(bx + 40),
          y: curY - 80,
          width: 144,
          height: 28,
          pipeEnemyLimit: 3,
          pipeCollapseMs: 1300,
        });
      } else if (scheduledMech === 'trapdoor') {
        add({
          type: 'trapdoor',
          x: snap16(bx + 64),
          y: curY - 64,
          width: 80,
          height: 18,
          trapDelayMs: 220,
          trapRecloseMs: 2000,
        });
      } else if (scheduledMech === 'fogzone') {
        add({
          type: 'fogzone',
          x: bx - 32,
          y: curY - 208,
          width: 320,
          height: 224,
          fogIntensity: 0.85,
          fogLightRadius: 190,
          fogColor: '#020617',
        });
      } else if (scheduledMech === 'blackhole') {
        add({
          type: 'blackhole',
          x: snap16(bx + blockW / 2 - 24),
          y: curY - 160,
          width: 48,
          height: 48,
          blackHoleRadius: 160,
          blackHoleStrength: 380,
        });
      } else if (scheduledMech === 'sawblade') {
        add({
          type: 'sawblade',
          x: snap16(bx + blockW / 2 - 22),
          y: curY - 88,
          width: 44,
          height: 44,
          moveAxis: 'horizontal',
          moveRange: 112,
          moveSpeed: 2.4,
        });
      } else if (scheduledMech === 'laserbeam') {
        add({
          type: 'laserbeam',
          x: snap16(bx + blockW - 48),
          y: curY - 128,
          width: 24,
          height: 112,
        });
      } else if (scheduledMech === 'chest') {
        add({
          type: 'chest',
          x: snap16(bx + 96),
          y: curY - 32,
          width: 36,
          height: 32,
          chestCoins: 20,
        });
      } else if (scheduledMech === 'starcoin' && starCoinPlaced < 3) {
        starCoinPlaced++;
        add({
          type: 'starcoin',
          x: snap16(bx + 96),
          y: curY - 96,
          width: 32,
          height: 32,
          starIndex: starCoinPlaced,
        });
      } else if (
        scheduledMech &&
        ['turret', 'shieldguard', 'spider', 'flyer', 'hopper', 'spikeball', 'chaser', 'spawner', 'dragonegg'].includes(scheduledMech) &&
        !intent.wantsNoEnemies
      ) {
        const dims = defaultDimsForType(scheduledMech);
        const yOff = scheduledMech === 'flyer' ? 96 : scheduledMech === 'spider' ? 140 : dims.height;
        add({
          type: scheduledMech,
          x: snap16(bx + blockW - 64),
          y: curY - yOff,
          width: dims.width,
          height: dims.height,
          ...buildElementPropsForType(scheduledMech, intent, s),
        });
      }

      const isCheckpointSec = intent.wantsCheckpoint && s === Math.floor(sectionCount / 2);
      if (!isCheckpointSec && !scheduledMech) {
        if (!intent.wantsNoSpikes && (intent.mechanics.has('spike') || (intent.difficulty !== 'Easy' && s % 2 === 1))) {
          add({
            type: 'spike',
            x: snap16(bx + blockW / 2 - 16),
            y: curY - 32,
            width: 32,
            height: 32,
            spikeDir: 'up',
          });
        }
        if (!intent.wantsNoEnemies && s % 2 === 0) {
          add({
            type: 'chaser',
            x: snap16(bx + blockW - 56),
            y: curY - 30,
            width: 30,
            height: 30,
            chaseSpeed: intent.difficulty === 'Insane' ? 3.2 : 2.3,
          });
        }
      }

      if (customObjects.length > 0 && !isCheckpointSec) {
        const obj = customObjects[(s - 1) % customObjects.length];
        add({
          type: obj.id,
          x: snap16(bx + 48),
          y: curY - (obj.height || 36),
          width: obj.width || 36,
          height: obj.height || 36,
        });
      }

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

    // Goal Pad (with Boss if requested)
    curX += dir * gapBase;
    const goalW = intent.mechanics.has('boss') ? 352 : 288;
    const goalBx = dir === 1 ? curX : curX - goalW;
    add({ type: mat.topType, x: goalBx, y: curY, width: goalW, height: 160 });
    if (intent.mechanics.has('boss') && !intent.wantsNoEnemies) {
      add({
        type: 'boss',
        x: snap16(goalBx + 96),
        y: curY - 56,
        width: 56,
        height: 56,
        bossHp: 120,
        chaseSpeed: 2.2,
      });
    }
    add({
      type: intent.gameMode === 'coin_hunt' ? 'coinvault' : 'flag',
      x: dir === 1 ? goalBx + goalW - 80 : goalBx + 32,
      y: curY - (intent.gameMode === 'coin_hunt' ? 64 : 80),
      width: intent.gameMode === 'coin_hunt' ? 48 : 40,
      height: intent.gameMode === 'coin_hunt' ? 64 : 80,
    });
  }

  // Pass 4: Strict Prompt Compliance Verification & Physics Reachability Audit
  const finalElements = verifyAndEnforcePromptCompliance(elements, intent, mat, stamp);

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
    elements: finalElements,
    ...(customObjects.length > 0 ? { customObjects } : {}),
  };
}

export function generateInHousePlugin(
  prompt: string,
  model: TrainedCorpusModel
): {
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
    .filter(
      (w) =>
        w.length >= 3 &&
        !['make', 'create', 'build', 'plugin', 'item', 'with', 'that', 'when', 'player'].includes(
          w.toLowerCase()
        )
    );
  const titleBase =
    words
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ') || 'Custom Relic';

  const isEnemy =
    /\b(enemy|bad guy|boss|monster|guard|patrol|stomp|chase|slime|bot|drone)\b/.test(lower);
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
        {
          id: `shp_${stamp}_1`,
          kind: 'rect',
          x: 50,
          y: 54,
          width: 58,
          height: 52,
          radius: 26,
          color: '#991b1b',
          strokeColor: '#fca5a5',
          strokeWidth: 3,
          opacity: 1,
          rotation: 0,
        },
        {
          id: `shp_${stamp}_2`,
          kind: 'triangle',
          x: 28,
          y: 22,
          width: 18,
          height: 18,
          radius: 10,
          color: primaryColor,
          strokeColor: '#ffffff',
          strokeWidth: 2,
          opacity: 1,
          rotation: 0,
        },
        {
          id: `shp_${stamp}_3`,
          kind: 'triangle',
          x: 72,
          y: 22,
          width: 18,
          height: 18,
          radius: 10,
          color: primaryColor,
          strokeColor: '#ffffff',
          strokeWidth: 2,
          opacity: 1,
          rotation: 0,
        },
        {
          id: `shp_${stamp}_4`,
          kind: 'circle',
          x: 38,
          y: 48,
          width: 14,
          height: 14,
          radius: 7,
          color: '#fef08a',
          strokeColor: '#0f172a',
          strokeWidth: 2,
          opacity: 1,
          rotation: 0,
        },
        {
          id: `shp_${stamp}_5`,
          kind: 'circle',
          x: 62,
          y: 48,
          width: 14,
          height: 14,
          radius: 7,
          color: '#fef08a',
          strokeColor: '#0f172a',
          strokeWidth: 2,
          opacity: 1,
          rotation: 0,
        },
      ]
    : isCoin || isShield || isGravity
    ? [
        {
          id: `shp_${stamp}_1`,
          kind: 'ring',
          x: 50,
          y: 50,
          width: 72,
          height: 72,
          radius: 36,
          color: primaryColor,
          strokeColor: '#ffffff',
          strokeWidth: 3,
          opacity: 0.9,
          rotation: 0,
        },
        {
          id: `shp_${stamp}_2`,
          kind: 'star',
          x: 50,
          y: 50,
          width: 46,
          height: 46,
          radius: 23,
          color: '#fef08a',
          strokeColor: primaryColor,
          strokeWidth: 2,
          opacity: 1,
          rotation: 0,
        },
      ]
    : isSolid
    ? [
        {
          id: `shp_${stamp}_1`,
          kind: 'rect',
          x: 50,
          y: 50,
          width: 76,
          height: 76,
          radius: 38,
          color: '#334155',
          strokeColor: primaryColor,
          strokeWidth: 4,
          opacity: 1,
          rotation: 0,
        },
        {
          id: `shp_${stamp}_2`,
          kind: 'star',
          x: 50,
          y: 50,
          width: 32,
          height: 32,
          radius: 16,
          color: primaryColor,
          strokeColor: '#ffffff',
          strokeWidth: 2,
          opacity: 0.95,
          rotation: 0,
        },
      ]
    : [
        {
          id: `shp_${stamp}_1`,
          kind: 'circle',
          x: 50,
          y: 50,
          width: 68,
          height: 68,
          radius: 34,
          color: primaryColor,
          strokeColor: '#e0f2fe',
          strokeWidth: 3,
          opacity: 1,
          rotation: 0,
        },
        {
          id: `shp_${stamp}_2`,
          kind: 'triangle',
          x: 50,
          y: 46,
          width: 34,
          height: 34,
          radius: 17,
          color: '#fef08a',
          strokeColor: '#ffffff',
          strokeWidth: 2,
          opacity: 1,
          rotation: 0,
        },
      ];

  const blocks: any[] = [];
  let code = '';
  let useCustomCode = false;

  if (isEnemy) {
    useCustomCode = true;
    blocks.push({
      id: `blk_${stamp}_tick`,
      type: 'on_tick',
      children: [
        { id: `blk_${stamp}_ch`, type: 'chase_player', speed: 2.2 },
        {
          id: `blk_${stamp}_ite`,
          type: 'if_then_else',
          condition: 'player_falling',
          children: [{ id: `blk_${stamp}_p1`, type: 'spawn_particles', color: '#fef08a', amount: 12 }],
          elseChildren: [{ id: `blk_${stamp}_p2`, type: 'spawn_particles', color: primaryColor, amount: 4 }],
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
      id: `blk_${stamp}_tick`,
      type: 'on_tick',
      children: [
        {
          id: `blk_${stamp}_ikp`,
          type: 'if_key_pressed',
          keyCode,
          children: [
            {
              id: `blk_${stamp}_it`,
              type: 'if_then',
              condition: 'player_near',
              conditionValue: 180,
              children: [
                { id: `blk_${stamp}_lp`, type: 'launch_player', vx: 6, vy: -14 },
                { id: `blk_${stamp}_sp`, type: 'spawn_particles', color: primaryColor, amount: 14 },
                { id: `blk_${stamp}_ps`, type: 'play_sound', soundName: 'spring' },
              ],
            },
          ],
        },
      ],
    });
  } else if (isShield) {
    blocks.push({
      id: `blk_${stamp}_touch`,
      type: 'on_touch',
      children: [
        { id: `blk_${stamp}_sh`, type: 'grant_shield', seconds: 6 },
        { id: `blk_${stamp}_sp`, type: 'spawn_particles', color: primaryColor, amount: 16 },
        { id: `blk_${stamp}_ps`, type: 'play_sound', soundName: 'checkpoint' },
        { id: `blk_${stamp}_hi`, type: 'hide_item' },
      ],
    });
  } else if (isGravity) {
    blocks.push({
      id: `blk_${stamp}_touch`,
      type: 'on_touch',
      children: [
        { id: `blk_${stamp}_sg`, type: 'set_gravity', scale: 0.55 },
        { id: `blk_${stamp}_sp`, type: 'spawn_particles', color: primaryColor, amount: 14 },
        { id: `blk_${stamp}_ps`, type: 'play_sound', soundName: 'spring' },
      ],
    });
  } else if (isCoin) {
    blocks.push({
      id: `blk_${stamp}_touch`,
      type: 'on_touch',
      children: [
        { id: `blk_${stamp}_gc`, type: 'give_coin', amount: 3 },
        { id: `blk_${stamp}_sp`, type: 'spawn_particles', color: '#facc15', amount: 14 },
        { id: `blk_${stamp}_ps`, type: 'play_sound', soundName: 'coin' },
        { id: `blk_${stamp}_hi`, type: 'hide_item' },
      ],
    });
  } else {
    blocks.push({
      id: `blk_${stamp}_touch`,
      type: 'on_touch',
      children: [
        { id: `blk_${stamp}_lp`, type: 'launch_player', vx: 0, vy: -16 },
        { id: `blk_${stamp}_sp`, type: 'spawn_particles', color: primaryColor, amount: 14 },
        { id: `blk_${stamp}_ps`, type: 'play_sound', soundName: 'spring' },
      ],
    });
  }

  return {
    pluginTitle: `${titleBase} Plugin`.slice(0, 48),
    pluginDescription:
      `In-house plugin built from ${model.stats.totalMapsCount} maps & storage data for: ${cleanPrompt}`.slice(
        0,
        180
      ),
    itemName: titleBase.slice(0, 32),
    itemDescription: cleanPrompt.slice(0, 140),
    baseBehavior,
    shapes,
    blocks,
    ...(code ? { code, useCustomCode } : { useCustomCode: false }),
  };
}

// =========================================================================
// CUBIO.AI PROJECT STITCH BACKEND ENGINE
// Curates map sequence + generates smooth cohesive transitions between maps
// =========================================================================

export interface StitchMapCandidateMeta {
  id: string;
  title?: string;
  theme?: string;
  difficulty?: string;
  playCount?: number;
  clearCount?: number;
  likesCount?: number;
  elementTypes?: string[];
  hasGravityFlip?: boolean;
}

export interface StitchSequencePlanResult {
  orderedMapIds: string[];
  seamDirectives: Array<{
    fromMapId: string;
    toMapId: string;
    bridgeMaterial: string;
    accentMechanic: 'coins' | 'spring' | 'boostpad' | 'dashring' | 'windfan';
    transitionStyle: 'smooth' | 'ascending' | 'turbo';
  }>;
  modelName: string;
}

const DIFFICULTY_RANK: Record<string, number> = {
  Easy: 1,
  Normal: 2,
  Hard: 3,
  Insane: 4,
};

function themeMaterialForStitch(theme?: string): string {
  switch (theme) {
    case 'Cyber':
      return 'metal';
    case 'Volcano':
      return 'stone';
    case 'Underground':
      return 'brick';
    case 'Cosmic':
      return 'glassblock';
    case 'Christmas':
      return 'ice';
    default:
      return 'grass';
  }
}

const STITCH_STANDABLE_TYPES = new Set([
  'grass',
  'ground',
  'platform',
  'stone',
  'brick',
  'wood',
  'metal',
  'girder',
  'scaffold',
  'glassblock',
  'ice',
  'slime',
  'haybale',
  'cloudpad',
  'conveyor',
  'movingplatform',
]);

export function planProjectStitchWithCubioAi(params: {
  candidates: StitchMapCandidateMeta[];
  model?: TrainedCorpusModel | null;
  lastMapId?: string;
  seed?: string;
}): StitchSequencePlanResult {
  const { candidates, model, lastMapId, seed } = params;
  const filteredCandidates = (candidates || []).filter((c) => {
    const types = Array.isArray(c.elementTypes) ? c.elementTypes : [];
    if (types.length === 0) return true;
    const hasFloor = types.some((t) => STITCH_STANDABLE_TYPES.has(t));
    const hasGoal = types.includes('flag') || types.includes('coinvault');
    return hasFloor && hasGoal;
  });
  const activePool = filteredCandidates.length > 0 ? filteredCandidates : candidates;

  if (!activePool || activePool.length === 0) {
    return {
      orderedMapIds: [],
      seamDirectives: [],
      modelName: model?.stats.modelName || 'cubio-v3',
    };
  }

  const rng = createRng(
    seed || `stitch:${Date.now()}:${Math.random().toString(36).slice(2, 10)}:${activePool.length}`
  );

  // Truly randomize map selection and order on every run via Fisher-Yates shuffle
  const ordered: StitchMapCandidateMeta[] = [...activePool];
  for (let i = ordered.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = ordered[i];
    ordered[i] = ordered[j];
    ordered[j] = tmp;
  }

  // Avoid immediately repeating lastMapId as the first map when alternatives exist
  if (lastMapId && ordered.length > 1 && ordered[0].id === lastMapId) {
    const swapIdx = 1 + Math.floor(rng() * (ordered.length - 1));
    const tmp = ordered[0];
    ordered[0] = ordered[swapIdx];
    ordered[swapIdx] = tmp;
  }

  const seamDirectives: StitchSequencePlanResult['seamDirectives'] = [];
  for (let i = 0; i < ordered.length - 1; i++) {
    const a = ordered[i];
    const b = ordered[i + 1];
    const aTypes = new Set(a.elementTypes || []);
    const bTypes = new Set(b.elementTypes || []);
    let accentMechanic: 'coins' | 'spring' | 'boostpad' | 'dashring' | 'windfan' = 'coins';
    if (bTypes.has('dashring') || aTypes.has('dashring')) accentMechanic = 'dashring';
    else if (bTypes.has('boostpad') || b.theme === 'Cyber') accentMechanic = 'boostpad';
    else if (bTypes.has('windfan')) accentMechanic = 'windfan';
    else if (bTypes.has('spring')) accentMechanic = 'spring';

    const rankA = DIFFICULTY_RANK[a.difficulty || 'Normal'] || 2;
    const rankB = DIFFICULTY_RANK[b.difficulty || 'Normal'] || 2;
    seamDirectives.push({
      fromMapId: a.id,
      toMapId: b.id,
      bridgeMaterial: themeMaterialForStitch(b.theme || a.theme),
      accentMechanic,
      transitionStyle: rankB > rankA ? 'ascending' : accentMechanic === 'boostpad' ? 'turbo' : 'smooth',
    });
  }

  return {
    orderedMapIds: ordered.map((m) => m.id),
    seamDirectives,
    modelName: model?.stats.modelName || 'cubio-v3',
  };
}

/**
 * Generates cohesive AI-tuned decoration/guide accents at a Project Stitch seam
 * so transitions between stitched courses feel smooth and handcrafted.
 */
export function buildAiSeamEnhancements(params: {
  prefix: string;
  seamX: number;
  seamY: number;
  islandWidth: number;
  prevTheme?: string;
  nextTheme?: string;
  accentMechanic?: 'coins' | 'spring' | 'boostpad' | 'dashring' | 'windfan';
}): Array<Record<string, any>> {
  const { prefix, seamX, seamY, islandWidth, prevTheme, nextTheme, accentMechanic } = params;
  const out: Array<Record<string, any>> = [];
  const theme = nextTheme || prevTheme || 'Grassland';
  const mat = themeMaterialForStitch(theme);

  // Subtle decorative lantern / rune beacon on the left side of checkpoint island
  const markerType =
    theme === 'Cyber' || theme === 'Underground' || theme === 'Cosmic' ? 'lantern' : 'flower';
  const mh = markerType === 'lantern' ? 72 : 32;
  const mw = markerType === 'lantern' ? 32 : 36;
  out.push({
    id: `${prefix}_ai_beacon`,
    type: markerType,
    x: Math.round(seamX + 14),
    y: Math.round(seamY - mh),
    width: mw,
    height: mh,
    behavior: 'decor',
  });

  // Subtle directional arrow + particle atmosphere at checkpoint island
  out.push({
    id: `${prefix}_ai_arrow`,
    type: 'arrow',
    x: Math.round(seamX + islandWidth - 48),
    y: Math.round(seamY - 56),
    width: 48,
    height: 48,
    color: theme === 'Volcano' ? '#f97316' : theme === 'Cyber' ? '#22d3ee' : '#34d399',
    rotation: 0,
    behavior: 'decor',
  });

  if (accentMechanic === 'boostpad' && mat !== 'ice') {
    out.push({
      id: `${prefix}_ai_boost`,
      type: 'boostpad',
      x: Math.round(seamX + islandWidth - 68),
      y: Math.round(seamY - 18),
      width: 64,
      height: 18,
      boostDir: 'right',
    });
  }

  return out;
}

export interface NpcMapSummary {
  authorName?: string;
  description?: string;
  gameMode?: string;
  totalElements?: number;
  elementCounts?: Record<string, number>;
  aheadElements?: string[];
  behindElements?: string[];
  goalDirection?: string;
  goalDistanceBlocks?: number;
  checkpointCount?: number;
  nearestCheckpointDirection?: string;
  otherNpcNames?: string[];
  signTexts?: string[];
  worldRecordSec?: number;
  worldRecordHolder?: string;
}

export interface NpcChatContext {
  npcName: string;
  npcPrompt?: string;
  autoMode?: boolean;
  playerName?: string;
  playerMessage: string;
  history?: Array<{ role: 'user' | 'npc'; text: string }>;
  mapTitle?: string;
  mapTheme?: string;
  mapDifficulty?: string;
  coinsCollected?: number;
  coinsTotal?: number;
  deaths?: number;
  elapsedSec?: number;
  nearbyMechanics?: string[];
  mapSummary?: NpcMapSummary;
  model?: TrainedCorpusModel | null;
}

export interface NpcChatReplyResult {
  reply: string;
  npcName: string;
  modelName: string;
}

const ELEMENT_FRIENDLY_NAMES: Record<string, { singular: string; plural: string; category: string }> = {
  grass: { singular: 'grass block', plural: 'grass blocks', category: 'terrain' },
  ground: { singular: 'ground block', plural: 'ground blocks', category: 'terrain' },
  platform: { singular: 'floating platform', plural: 'floating platforms', category: 'terrain' },
  movingplatform: { singular: 'moving platform', plural: 'moving platforms', category: 'platform' },
  fallingplatform: { singular: 'falling platform', plural: 'falling platforms', category: 'platform' },
  crumble: { singular: 'crumble block', plural: 'crumble blocks', category: 'platform' },
  beatblock: { singular: 'beat block', plural: 'beat blocks', category: 'platform' },
  switchblock: { singular: 'switch block', plural: 'switch blocks', category: 'platform' },
  bridgeblock: { singular: 'bridge block', plural: 'bridge blocks', category: 'platform' },
  cloudpad: { singular: 'cloud pad', plural: 'cloud pads', category: 'platform' },
  ice: { singular: 'ice block', plural: 'ice blocks', category: 'terrain' },
  slime: { singular: 'slime block', plural: 'slime blocks', category: 'helper' },
  water: { singular: 'water pool', plural: 'water pools', category: 'terrain' },
  conveyor: { singular: 'conveyor belt', plural: 'conveyor belts', category: 'platform' },
  spike: { singular: 'spike', plural: 'spikes', category: 'hazard' },
  lava: { singular: 'lava pit', plural: 'lava pits', category: 'hazard' },
  sawblade: { singular: 'sawblade', plural: 'sawblades', category: 'hazard' },
  blackhole: { singular: 'black hole', plural: 'black holes', category: 'hazard' },
  laserbeam: { singular: 'laser beam', plural: 'laser beams', category: 'hazard' },
  chaser: { singular: 'chaser enemy', plural: 'chaser enemies', category: 'enemy' },
  hopper: { singular: 'hopper enemy', plural: 'hopper enemies', category: 'enemy' },
  flyer: { singular: 'flying enemy', plural: 'flying enemies', category: 'enemy' },
  turret: { singular: 'turret', plural: 'turrets', category: 'enemy' },
  shieldguard: { singular: 'shield guard', plural: 'shield guards', category: 'enemy' },
  spider: { singular: 'ceiling spider', plural: 'ceiling spiders', category: 'enemy' },
  spikeball: { singular: 'spike ball', plural: 'spike balls', category: 'enemy' },
  boss: { singular: 'boss enemy', plural: 'bosses', category: 'enemy' },
  spring: { singular: 'spring pad', plural: 'spring pads', category: 'helper' },
  bouncewall: { singular: 'bounce wall', plural: 'bounce walls', category: 'helper' },
  boostpad: { singular: 'boost pad', plural: 'boost pads', category: 'helper' },
  windfan: { singular: 'wind fan', plural: 'wind fans', category: 'helper' },
  bumperorb: { singular: 'bumper orb', plural: 'bumper orbs', category: 'helper' },
  dashring: { singular: 'dash ring', plural: 'dash rings', category: 'helper' },
  shieldorb: { singular: 'shield orb', plural: 'shield orbs', category: 'helper' },
  portal: { singular: 'warp portal', plural: 'warp portals', category: 'helper' },
  gravityflip: { singular: 'gravity flip', plural: 'gravity flips', category: 'helper' },
  gravitypipe: { singular: 'gravity pipe', plural: 'gravity pipes', category: 'helper' },
  trapdoor: { singular: 'trapdoor', plural: 'trapdoors', category: 'platform' },
  crate: { singular: 'pushable crate', plural: 'pushable crates', category: 'helper' },
  fogzone: { singular: 'fog zone', plural: 'fog zones', category: 'terrain' },
  scaleblock: { singular: 'size shifter', plural: 'size shifters', category: 'helper' },
  invisibilitytoken: { singular: 'invisibility token', plural: 'invisibility tokens', category: 'helper' },
  coin: { singular: 'coin', plural: 'coins', category: 'collectible' },
  starcoin: { singular: 'star coin', plural: 'star coins', category: 'collectible' },
  chest: { singular: 'treasure chest', plural: 'treasure chests', category: 'collectible' },
  key: { singular: 'key', plural: 'keys', category: 'collectible' },
  lockeddoor: { singular: 'locked door', plural: 'locked doors', category: 'door' },
  door: { singular: 'door', plural: 'doors', category: 'door' },
  checkpoint: { singular: 'checkpoint', plural: 'checkpoints', category: 'goal' },
  flag: { singular: 'finish flag', plural: 'finish flags', category: 'goal' },
  coinvault: { singular: 'coin vault', plural: 'coin vaults', category: 'goal' },
  trigger: { singular: 'trigger', plural: 'triggers', category: 'helper' },
  spawner: { singular: 'enemy spawner', plural: 'enemy spawners', category: 'enemy' },
  npc_car: { singular: 'car', plural: 'cars', category: 'vehicle' },
  car_train: { singular: 'train crossing', plural: 'train crossings', category: 'vehicle' },
  car_train_track: { singular: 'train track', plural: 'train tracks', category: 'vehicle' },
  car_truck: { singular: 'truck', plural: 'trucks', category: 'vehicle' },
  car_sportscar: { singular: 'sports car', plural: 'sports cars', category: 'vehicle' },
  car_bus: { singular: 'bus', plural: 'buses', category: 'vehicle' },
  exp_giant_3x: { singular: '3x giant elixir', plural: '3x giant elixirs', category: 'powerup' },
  exp_enemy_morph: { singular: 'enemy morph mask', plural: 'enemy morph masks', category: 'powerup' },
  exp_magnet: { singular: 'coin magnet', plural: 'coin magnets', category: 'powerup' },
  exp_slowmo: { singular: 'time slowmo orb', plural: 'time slowmo orbs', category: 'powerup' },
  exp_phase: { singular: 'phase ghost cloak', plural: 'phase ghost cloaks', category: 'powerup' },
  exp_rainbow_bounce: { singular: 'rainbow bounce block', plural: 'rainbow bounce blocks', category: 'platform' },
  exp_surprise_box: { singular: 'mystery surprise box', plural: 'mystery surprise boxes', category: 'collectible' },
  exp_turbo_ice: { singular: 'turbo slide block', plural: 'turbo slide blocks', category: 'platform' },
  exp_zero_g_zone: { singular: 'moon bubble zone', plural: 'moon bubble zones', category: 'terrain' },
  cubio_npc: { singular: 'person', plural: 'people', category: 'npc' },
  signpost: { singular: 'signpost', plural: 'signposts', category: 'decor' },
  text: { singular: 'sign', plural: 'signs', category: 'decor' },
};

const MECHANIC_EXPLANATIONS: Array<{
  keys: string[];
  type?: string;
  explanation: string;
}> = [
  {
    keys: ['spring', 'bounce pad', 'trampoline'],
    type: 'spring',
    explanation: 'Spring pads launch you high into the air — hold Jump right as you touch one to get extra lift.',
  },
  {
    keys: ['boostpad', 'boost pad', 'speed pad'],
    type: 'boostpad',
    explanation: 'Boost pads shoot you sideways at high speed in the direction their arrows point.',
  },
  {
    keys: ['bouncewall', 'bounce wall'],
    type: 'bouncewall',
    explanation: 'Bounce walls kick you off horizontally so you can chain wall-to-wall jumps.',
  },
  {
    keys: ['windfan', 'wind fan', 'fan'],
    type: 'windfan',
    explanation: 'Wind fans push you along their airstream — ride the current up or across wide gaps.',
  },
  {
    keys: ['dashring', 'dash ring'],
    type: 'dashring',
    explanation: 'Dash rings give you a quick midair burst when you pass through them.',
  },
  {
    keys: ['shieldorb', 'shield orb', 'shield'],
    type: 'shieldorb',
    explanation: 'A shield orb absorbs one hit from a hazard or enemy so you keep going instead of resetting.',
  },
  {
    keys: ['cloudpad', 'cloud pad'],
    type: 'cloudpad',
    explanation: 'Cloud pads hold you briefly in midair and bounce you softly before fading.',
  },
  {
    keys: ['beatblock', 'beat block'],
    type: 'beatblock',
    explanation: 'Beat blocks alternate between solid and phased-out on a steady rhythm — watch the pulse before jumping.',
  },
  {
    keys: ['switchblock', 'switch block'],
    type: 'switchblock',
    explanation: 'Switch blocks toggle on and off when triggered or stepped on.',
  },
  {
    keys: ['bridgeblock', 'bridge block'],
    type: 'bridgeblock',
    explanation: 'Bridge blocks open or close paths across gaps depending on their trigger state.',
  },
  {
    keys: ['crumble', 'crumbling', 'breakable'],
    type: 'crumble',
    explanation: 'Crumble blocks shake and break apart shortly after you step on them, then respawn a moment later.',
  },
  {
    keys: ['fallingplatform', 'falling platform', 'drop platform'],
    type: 'fallingplatform',
    explanation: 'Falling platforms drop down right after you land on them, so keep moving.',
  },
  {
    keys: ['movingplatform', 'moving platform'],
    type: 'movingplatform',
    explanation: 'Moving platforms carry you back and forth or up and down along their track.',
  },
  {
    keys: ['gravityflip', 'gravity flip'],
    type: 'gravityflip',
    explanation: 'Gravity flips invert gravity when you touch them so you walk and jump upside down.',
  },
  {
    keys: ['gravitypipe', 'gravity pipe', 'pipe'],
    type: 'gravitypipe',
    explanation: 'Gravity pipes launch or guide you quickly along a bend to reach upper or lower routes.',
  },
  {
    keys: ['portal', 'warp'],
    type: 'portal',
    explanation: 'Portals teleport you instantly to the matching portal with the same channel.',
  },
  {
    keys: ['door', 'doors'],
    type: 'door',
    explanation: 'Stand next to a door and press E to swing it open, or warp to its matching pair if it glows.',
  },
  {
    keys: ['lockeddoor', 'locked door', 'key', 'keys'],
    type: 'lockeddoor',
    explanation: 'Grab a matching colored key first, then touch or press E at the locked door to unlock it.',
  },
  {
    keys: ['spike', 'spikes'],
    type: 'spike',
    explanation: 'Spikes reset you back to your last checkpoint if you touch the sharp side.',
  },
  {
    keys: ['lava', 'magma'],
    type: 'lava',
    explanation: 'Lava resets you instantly on contact — jump clean over it or ride platforms above.',
  },
  {
    keys: ['sawblade', 'saw'],
    type: 'sawblade',
    explanation: 'Sawblades patrol back and forth on a set path. Watch their timing before crossing.',
  },
  {
    keys: ['blackhole', 'black hole'],
    type: 'blackhole',
    explanation: 'Black holes pull you toward their core — keep moving or use dashes and springs to escape their pull.',
  },
  {
    keys: ['laserbeam', 'laser'],
    type: 'laserbeam',
    explanation: 'Laser beams fire dangerous energy across a lane, often cycling on and off.',
  },
  {
    keys: ['chaser'],
    type: 'chaser',
    explanation: 'Chasers spot you when you get close and run after you — jump clean over them.',
  },
  {
    keys: ['hopper'],
    type: 'hopper',
    explanation: 'Hoppers bounce toward you in arcs — slip underneath when they leap or clear them cleanly.',
  },
  {
    keys: ['flyer'],
    type: 'flyer',
    explanation: 'Flyers patrol through the air and swoop when you enter range.',
  },
  {
    keys: ['turret'],
    type: 'turret',
    explanation: 'Turrets fire projectiles at steady intervals — duck behind cover or hop between shots.',
  },
  {
    keys: ['shieldguard', 'shield guard', 'guard'],
    type: 'shieldguard',
    explanation: 'Shield Guards carry a steel shield on the front — jump over and hit or stomp them from behind.',
  },
  {
    keys: ['spider', 'ceiling spider'],
    type: 'spider',
    explanation: 'Spiders cling hidden on the ceiling and drop onto your head when you walk under — spam E 5 times in 2 seconds to shake them off!',
  },
  {
    keys: ['spikeball', 'spike ball'],
    type: 'spikeball',
    explanation: 'Spike balls roll or patrol along platforms and hurt on contact.',
  },
  {
    keys: ['boss'],
    type: 'boss',
    explanation: 'Bosses patrol larger arenas with multiple hits — dodge their patterns and look for openings.',
  },
  {
    keys: ['train', 'car_train'],
    type: 'car_train',
    explanation: 'Trains blast past crossings after the warning light flashes red and the horn sounds — hop onto high ground or wait before crossing.',
  },
  {
    keys: ['car', 'cars', 'truck', 'bus', 'sports car', 'vehicle'],
    type: 'npc_car',
    explanation: 'NPC cars, trucks, and buses drive along roads and are safe to ride on top of like moving platforms.',
  },
  {
    keys: ['starcoin', 'star coin'],
    type: 'starcoin',
    explanation: 'Star coins are bonus collectibles usually tucked into trickier side paths.',
  },
  {
    keys: ['coinvault', 'coin vault', 'vault'],
    type: 'coinvault',
    explanation: 'The coin vault is the finish goal in Coin Hunt — grab all the coins in the level first to unlock it.',
  },
  {
    keys: ['chest', 'treasure'],
    type: 'chest',
    explanation: 'Chests pop open with bonus coins (and sometimes keys) when you reach them.',
  },
  {
    keys: ['checkpoint'],
    type: 'checkpoint',
    explanation: 'Checkpoints save your respawn spot mid-level so a mistake only sends you back there.',
  },
  {
    keys: ['crate', 'box'],
    type: 'crate',
    explanation: 'Crates can be pushed across the ground to reach high ledges or hold down switches.',
  },
  {
    keys: ['ice', 'slime'],
    type: 'ice',
    explanation: 'Ice makes your footsteps slippery with extra slide, while slime slows horizontal drift or gives soft bounce.',
  },
  {
    keys: ['fogzone', 'fog'],
    type: 'fogzone',
    explanation: 'Fog zones dim the area around you with mist so only a glow near your character lights the path.',
  },
  {
    keys: ['invisibility', 'scaleblock', 'size'],
    type: 'scaleblock',
    explanation: 'Scale blocks shrink or grow your character to fit tight gaps or make big jumps, while invisibility tokens cloak you briefly.',
  },
  {
    keys: ['plugin', 'plugins', 'code block'],
    explanation: 'Plugins let creators attach custom logic blocks or scripts to any level item so it moves, triggers events, or spawns effects.',
  },
  {
    keys: ['train track', 'car_train_track', 'rail track', 'rails'],
    type: 'car_train_track',
    explanation: 'Train tracks guide where trains travel and climb across the map.',
  },
  {
    keys: ['3x giant', 'giant elixir', 'exp_giant_3x', 'bigger', 'giant mode'],
    type: 'exp_giant_3x',
    explanation: 'The 3x Giant Elixir grows you three times bigger so you can smash crumble blocks and defeat enemies right on contact.',
  },
  {
    keys: ['enemy morph', 'morph mask', 'exp_enemy_morph', 'disguise'],
    type: 'exp_enemy_morph',
    explanation: 'Enemy Morph disguises you as a Chaser, Hopper (extra jump boost), or Flyer (midair glide) so other enemies leave you alone.',
  },
  {
    keys: ['magnet', 'coin magnet', 'exp_magnet'],
    type: 'exp_magnet',
    explanation: 'Coin Magnet pulls nearby regular coins and star coins straight toward you automatically.',
  },
  {
    keys: ['slowmo', 'slow motion', 'exp_slowmo', 'time slow'],
    type: 'exp_slowmo',
    explanation: 'Time Slowmo slows down nearby enemies and turret shots while keeping you moving at full speed.',
  },
  {
    keys: ['phase ghost', 'phase cloak', 'exp_phase', 'ghost mode'],
    type: 'exp_phase',
    explanation: 'Phase Ghost makes you translucent with soft floating and lets you pass right through spikes, lasers, and enemies safely.',
  },
  {
    keys: ['rainbow bounce', 'rainbow block', 'exp_rainbow_bounce'],
    type: 'exp_rainbow_bounce',
    explanation: 'Rainbow Bounce Blocks launch you sky-high with rainbow sparks when you land on top — hold Jump for maximum height.',
  },
  {
    keys: ['surprise box', 'mystery box', 'question block', 'exp_surprise_box'],
    type: 'exp_surprise_box',
    explanation: 'Mystery Surprise Boxes pop confetti and award +3 bonus coins the first time you bump or step on them.',
  },
  {
    keys: ['turbo slide', 'turbo ice', 'speed ice', 'exp_turbo_ice'],
    type: 'exp_turbo_ice',
    explanation: 'Turbo Slide Blocks send you gliding across terrain at super speed with neon cyan sparks.',
  },
  {
    keys: ['moon bubble', 'zero g', 'zero gravity', 'exp_zero_g_zone'],
    type: 'exp_zero_g_zone',
    explanation: 'Moon Bubble zones lower gravity dramatically so you can float, swim, and steer freely through midair.',
  },
  {
    keys: ['expansion pack', 'cubio expansion'],
    explanation: 'The Cubio Expansion Pack is an official add-on with 3x Giant, Enemy Morph, Coin Magnet, Time Slowmo, Phase Ghost, Rainbow Bounce, Mystery Surprise Box, Turbo Slide, and Moon Bubble blocks.',
  },
  {
    keys: ['extension', 'extensions'],
    explanation: 'Extensions are official add-on packs like NPCs, Vehicles, and the Cubio Expansion Pack that you can enable right inside /extensions without any computer downloads.',
  },
];

const NOUN_TO_ELEMENT_TYPES: Array<{ patterns: RegExp; types: string[]; label: string }> = [
  { patterns: /\b(coin|coins)\b/, types: ['coin'], label: 'regular coins' },
  { patterns: /\b(star coin|star coins|starcoin)\b/, types: ['starcoin'], label: 'star coins' },
  { patterns: /\b(spike|spikes)\b/, types: ['spike'], label: 'spikes' },
  { patterns: /\b(lava|magma)\b/, types: ['lava'], label: 'lava' },
  { patterns: /\b(saw|saws|sawblade|sawblades)\b/, types: ['sawblade'], label: 'sawblades' },
  { patterns: /\b(spring|springs|bounce pad|trampoline)\b/, types: ['spring', 'exp_rainbow_bounce'], label: 'spring pads' },
  { patterns: /\b(boost|boostpad|boost pad|speed pad)\b/, types: ['boostpad'], label: 'boost pads' },
  { patterns: /\b(portal|portals|warp)\b/, types: ['portal'], label: 'portals' },
  { patterns: /\b(door|doors)\b/, types: ['door', 'lockeddoor'], label: 'doors' },
  { patterns: /\b(key|keys)\b/, types: ['key'], label: 'keys' },
  { patterns: /\b(checkpoint|checkpoints|save)\b/, types: ['checkpoint'], label: 'checkpoints' },
  { patterns: /\b(train track|train tracks|rails|track)\b/, types: ['car_train_track'], label: 'train tracks' },
  { patterns: /\b(train|trains)\b/, types: ['car_train'], label: 'trains' },
  { patterns: /\b(car|cars|truck|trucks|bus|buses|vehicle|vehicles|traffic)\b/, types: ['npc_car', 'car_truck', 'car_sportscar', 'car_bus'], label: 'vehicles' },
  {
    patterns: /\b(powerup|powerups|giant|morph|magnet|slowmo|phase|rainbow|surprise|mystery|turbo|moon bubble|zero-g|zero g)\b/,
    types: [
      'exp_giant_3x',
      'exp_enemy_morph',
      'exp_magnet',
      'exp_slowmo',
      'exp_phase',
      'exp_rainbow_bounce',
      'exp_surprise_box',
      'exp_turbo_ice',
      'exp_zero_g_zone',
    ],
    label: 'expansion powerups & fun blocks',
  },
  { patterns: /\b(enemy|enemies|monster|monsters|chaser|hopper|flyer|turret|shieldguard|guard|spider|boss)\b/, types: ['chaser', 'hopper', 'flyer', 'turret', 'shieldguard', 'spider', 'spikeball', 'boss'], label: 'enemies' },
  { patterns: /\b(platform|platforms|moving platform)\b/, types: ['platform', 'movingplatform', 'fallingplatform', 'crumble', 'beatblock'], label: 'platforms' },
  { patterns: /\b(ice)\b/, types: ['ice'], label: 'ice' },
  { patterns: /\b(slime)\b/, types: ['slime'], label: 'slime' },
  { patterns: /\b(water|pool)\b/, types: ['water'], label: 'water' },
  { patterns: /\b(gravity)\b/, types: ['gravityflip', 'gravitypipe'], label: 'gravity flippers' },
  { patterns: /\b(wind|fan|fans)\b/, types: ['windfan'], label: 'wind fans' },
  { patterns: /\b(chest|chests|treasure)\b/, types: ['chest'], label: 'chests' },
  { patterns: /\b(crate|crates|box|boxes)\b/, types: ['crate'], label: 'crates' },
  { patterns: /\b(black hole|blackhole)\b/, types: ['blackhole'], label: 'black holes' },
  { patterns: /\b(laser|lasers)\b/, types: ['laserbeam'], label: 'lasers' },
  { patterns: /\b(npc|npcs|people|person|someone else)\b/, types: ['cubio_npc'], label: 'other people' },
  { patterns: /\b(sign|signs|signpost)\b/, types: ['text', 'signpost'], label: 'signs' },
  { patterns: /\b(flag|goal|finish|vault|end|exit)\b/, types: ['flag', 'coinvault'], label: 'the finish goal' },
];

function evaluateSimpleMath(raw: string): { expr: string; result: string } | null {
  const normalized = raw
    .toLowerCase()
    .replace(/\bplus\b/g, '+')
    .replace(/\bminus\b/g, '-')
    .replace(/\btimes\b|\bmultiplied by\b/g, '*')
    .replace(/\bdivided by\b|\bover\b/g, '/')
    .replace(/×/g, '*')
    .replace(/÷/g, '/');

  const halfMatch = normalized.match(/\bhalf of\s+(-?\d+(?:\.\d+)?)\b/);
  if (halfMatch) {
    const n = Number(halfMatch[1]);
    if (Number.isFinite(n)) return { expr: `half of ${n}`, result: String(Number((n / 2).toFixed(4))) };
  }
  const doubleMatch = normalized.match(/\bdouble\s+(-?\d+(?:\.\d+)?)\b/);
  if (doubleMatch) {
    const n = Number(doubleMatch[1]);
    if (Number.isFinite(n)) return { expr: `double ${n}`, result: String(Number((n * 2).toFixed(4))) };
  }
  const sqrtMatch = normalized.match(/\b(?:square root of|sqrt)\s+(-?\d+(?:\.\d+)?)\b/);
  if (sqrtMatch) {
    const n = Number(sqrtMatch[1]);
    if (Number.isFinite(n) && n >= 0) {
      return { expr: `the square root of ${n}`, result: String(Number(Math.sqrt(n).toFixed(4))) };
    }
  }
  const pctMatch = normalized.match(/\b(-?\d+(?:\.\d+)?)\s*%\s*of\s*(-?\d+(?:\.\d+)?)\b/);
  if (pctMatch) {
    const p = Number(pctMatch[1]);
    const b = Number(pctMatch[2]);
    if (Number.isFinite(p) && Number.isFinite(b)) {
      return { expr: `${p}% of ${b}`, result: String(Number(((p / 100) * b).toFixed(4))) };
    }
  }

  const binMatch = normalized.match(/(-?\d+(?:\.\d+)?)\s*([+\-*/^])\s*(-?\d+(?:\.\d+)?)/);
  if (binMatch) {
    const a = Number(binMatch[1]);
    const op = binMatch[2];
    const b = Number(binMatch[3]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    let val: number | null = null;
    if (op === '+') val = a + b;
    else if (op === '-') val = a - b;
    else if (op === '*') val = a * b;
    else if (op === '/') {
      if (b === 0) return { expr: `${a} / 0`, result: 'undefined (cannot divide by zero)' };
      val = a / b;
    } else if (op === '^') {
      if (Math.abs(b) <= 20) val = Math.pow(a, b);
    }
    if (val !== null && Number.isFinite(val)) {
      return {
        expr: `${a} ${op} ${b}`,
        result: Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4))),
      };
    }
  }
  return null;
}

function answerGeneralKnowledge(lower: string, userMsg: string): string | null {
  // Unit conversions & quick numeric facts
  const convTempC = lower.match(/(-?\d+(?:\.\d+)?)\s*(?:degrees?\s*)?(?:c|celsius)\s*(?:to|in)\s*(?:f|fahrenheit)/);
  if (convTempC) {
    const c = Number(convTempC[1]);
    return `${c} degrees Celsius is ${Number(((c * 9) / 5 + 32).toFixed(1))} degrees Fahrenheit.`;
  }
  const convTempF = lower.match(/(-?\d+(?:\.\d+)?)\s*(?:degrees?\s*)?(?:f|fahrenheit)\s*(?:to|in)\s*(?:c|celsius)/);
  if (convTempF) {
    const f = Number(convTempF[1]);
    return `${f} degrees Fahrenheit is ${Number((((f - 32) * 5) / 9).toFixed(1))} degrees Celsius.`;
  }
  const convMiles = lower.match(/(-?\d+(?:\.\d+)?)\s*miles?\s*(?:to|in)\s*(?:km|kilometers?)/);
  if (convMiles) {
    const m = Number(convMiles[1]);
    return `${m} miles is about ${Number((m * 1.60934).toFixed(2))} kilometers.`;
  }
  const convKm = lower.match(/(-?\d+(?:\.\d+)?)\s*(?:km|kilometers?)\s*(?:to|in)\s*miles?/);
  if (convKm) {
    const k = Number(convKm[1]);
    return `${k} kilometers is about ${Number((k * 0.621371).toFixed(2))} miles.`;
  }
  const convFeet = lower.match(/(-?\d+(?:\.\d+)?)\s*(?:ft|feet|foot)\s*(?:to|in)\s*(?:m|meters?)/);
  if (convFeet) {
    const ft = Number(convFeet[1]);
    return `${ft} feet is about ${Number((ft * 0.3048).toFixed(2))} meters.`;
  }

  // Word manipulation / spelling / counting
  const spellMatch = userMsg.match(/\bspell\s+(?:the word\s+)?["']?([a-zA-Z]{2,24})["']?/i);
  if (spellMatch) {
    const word = spellMatch[1];
    return `"${word}" is spelled ${word.toUpperCase().split('').join('-')}.`;
  }
  const reverseMatch = userMsg.match(/\breverse\s+["']?([a-zA-Z0-9 ]{2,28})["']?/i);
  if (reverseMatch) {
    const w = reverseMatch[1].trim();
    return `"${w}" backwards is "${w.split('').reverse().join('')}".`;
  }

  // Curated General Knowledge Bank (concise, natural human answers)
  const kb: Array<{ test: RegExp; answer: string }> = [
    { test: /\bwhy is the sky blue\b|\bsky blue\b/, answer: 'Sunlight scatters off gases in Earth\'s atmosphere, and short blue wavelengths scatter way more in all directions than red or yellow ones.' },
    { test: /\b(why is grass green|why are leaves green|chlorophyll|photosynthesis)\b/, answer: 'Plants use a pigment called chlorophyll for photosynthesis — it absorbs red and blue light for energy and reflects green back to our eyes.' },
    { test: /\b(how many planets|planets in the solar system|order of planets)\b/, answer: 'There are 8 planets orbiting the Sun: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, and Neptune.' },
    { test: /\b(largest planet|biggest planet)\b/, answer: 'Jupiter is the biggest planet in our solar system — over eleven times wider than Earth!' },
    { test: /\b(closest planet to the sun|smallest planet)\b/, answer: 'Mercury is both the smallest major planet and the closest one to the Sun.' },
    { test: /\b(red planet|mars)\b/, answer: 'Mars looks rusty red because its surface dust is full of iron oxide — literally rust.' },
    { test: /\b(saturn|rings of saturn)\b/, answer: 'Saturn\'s rings are made of billions of chunks of ice and rock orbiting around the planet.' },
    { test: /\b(sun|star is the sun|how hot is the sun)\b/, answer: 'The Sun is a huge ball of hot plasma fusing hydrogen into helium — its surface is roughly 5,500 degrees Celsius and sunlight takes about 8 minutes to reach Earth.' },
    { test: /\b(moon|how far is the moon|phases of the moon)\b/, answer: 'The Moon is Earth\'s natural satellite about 384,000 kilometers away, and its pull on our oceans causes high and low tides.' },
    { test: /\b(speed of light|how fast is light)\b/, answer: 'Light travels through empty space at about 299,792 kilometers per second — fast enough to loop Earth roughly seven and a half times in one second.' },
    { test: /\b(speed of sound|mach 1)\b/, answer: 'Sound travels at roughly 343 meters per second (around 767 mph) through warm air at sea level.' },
    { test: /\b(what is gravity|why do things fall|how does gravity work)\b/, answer: 'Gravity is the force that pulls any two objects with mass toward each other — Earth\'s gravity accelerates falling objects at about 9.8 meters per second squared.' },
    { test: /\b(black hole|black holes|event horizon)\b/, answer: 'In space, a black hole packs so much mass into a tiny region that not even light can escape once it crosses the event horizon.' },
    { test: /\b(what is water made of|chemical formula for water|h2o)\b/, answer: 'Water is H2O — two hydrogen atoms bonded to one oxygen atom.' },
    { test: /\b(boiling point|when does water boil)\b/, answer: 'At sea level, pure water boils at 100 degrees Celsius (212 degrees Fahrenheit).' },
    { test: /\b(freezing point|when does water freeze)\b/, answer: 'Pure water freezes at 0 degrees Celsius (32 degrees Fahrenheit).' },
    { test: /\b(why is the ocean salty|saltwater)\b/, answer: 'Rain and rivers slowly dissolve tiny amounts of minerals and salt from rocks on land and carry them into the ocean, where water evaporates and leaves the salt behind.' },
    { test: /\b(how does rain|rain come from|water cycle|clouds made of)\b/, answer: 'Clouds are tiny water droplets or ice crystals floating in the air. When enough droplets combine and grow heavy, gravity pulls them down as rain or snow.' },
    { test: /\b(lightning|thunder)\b/, answer: 'Lightning is a giant electrical spark inside storm clouds, and thunder is the shockwave from that spark superheating the surrounding air.' },
    { test: /\b(fastest animal|fastest land animal|cheetah)\b/, answer: 'The cheetah is the fastest land animal at up to 70 mph, while the peregrine falcon is the fastest overall in a dive at over 200 mph.' },
    { test: /\b(largest animal|biggest animal|blue whale)\b/, answer: 'The blue whale is the largest animal ever known to live on Earth — reaching nearly 100 feet long.' },
    { test: /\b(octopus|octopi|how many hearts)\b/, answer: 'An octopus has three hearts and nine brains — one central brain plus a small nerve cluster in each arm.' },
    { test: /\b(shark|sharks|dinosaur|dinosaurs)\b/, answer: 'Sharks have been swimming Earth\'s oceans for over 400 million years — actually longer than trees or dinosaurs!' },
    { test: /\b(how many continents|continents)\b/, answer: 'There are 7 continents: Africa, Antarctica, Asia, Europe, North America, Australia (Oceania), and South America.' },
    { test: /\b(how many oceans|oceans on earth)\b/, answer: 'Earth has 5 named oceans: the Pacific, Atlantic, Indian, Southern, and Arctic Oceans.' },
    { test: /\b(primary colors|rainbow colors|colors of the rainbow)\b/, answer: 'A rainbow splits white light into red, orange, yellow, green, blue, indigo, and violet. In painting, red, yellow, and blue are classic primary colors, while screens mix red, green, and blue.' },
    { test: /\b(what is coding|programming|javascript|typescript|python|html)\b/, answer: 'Coding is writing clear step-by-step instructions for a computer — languages like TypeScript, Python, and HTML power everything from games to websites.' },
    { test: /\b(pi|value of pi)\b/, answer: 'Pi is the ratio of a circle\'s circumference to its diameter, roughly 3.14159.' },
    { test: /\b(seconds in a day|minutes in a day|hours in a year|days in a year|days in a leap year)\b/, answer: 'There are 24 hours (1,440 minutes, or 86,400 seconds) in a day, and 365 days in a regular year (366 in a leap year).' },
    { test: /\b(meaning of life|42)\b/, answer: 'If you\'re thinking of sci-fi classics, the famous answer is 42 — though around here it\'s probably nailing a clean run and grabbing every star coin.' },
    { test: /\b(pizza|tacos|burger|ice cream|chocolate|coffee)\b/, answer: 'Now you\'re making me hungry! Honestly nothing beats freshly baked pizza or cold ice cream after a tough course.' },
  ];

  for (const item of kb) {
    if (item.test.test(lower)) return item.answer;
  }
  return null;
}

function interpretNpcPersona(promptRaw: string): {
  role: 'guide' | 'guard' | 'humorous' | 'cautious' | 'racer' | 'merchant' | 'general';
  sharedFact: string | null;
  secretOrCode: string | null;
  warnTopic: string | null;
} {
  const p = promptRaw.trim();
  const lower = p.toLowerCase();
  if (!p) {
    return { role: 'general', sharedFact: null, secretOrCode: null, warnTopic: null };
  }

  let role: 'guide' | 'guard' | 'humorous' | 'cautious' | 'racer' | 'merchant' | 'general' = 'general';
  if (/\b(guide|help|helper|teach|learn|tutor|mentor|explain|tip|hint|welcome|host)\b/.test(lower)) {
    role = 'guide';
  } else if (/\b(guard|knight|boss|villain|tough|grumpy|watch|protect|gatekeeper)\b/.test(lower)) {
    role = 'guard';
  } else if (/\b(funny|joke|clown|silly|goofy|comedy|laugh)\b/.test(lower)) {
    role = 'humorous';
  } else if (/\b(scared|nervous|shy|worried|careful|panic)\b/.test(lower)) {
    role = 'cautious';
  } else if (/\b(speed|race|racer|fast|record|runner)\b/.test(lower)) {
    role = 'racer';
  } else if (/\b(shop|merchant|trader|coin|gold|treasure|rich)\b/.test(lower)) {
    role = 'merchant';
  }

  let secretOrCode: string | null = null;
  const codeMatch = p.match(/\b(?:secret|password|code|passcode)\s*(?:is|:|=)\s*([a-zA-Z0-9 _-]{1,40})/i);
  if (codeMatch) {
    secretOrCode = codeMatch[1].trim();
  }

  let warnTopic: string | null = null;
  const warnMatch = p.match(/\b(?:warn|watch out for|careful of|danger(?:ous)?)\s+(?:the\s+|about\s+)?([^.!?]{3,60})/i);
  if (warnMatch) {
    warnTopic = warnMatch[1].trim();
  }

  let sharedFact: string | null = null;
  const tellMatch = p.match(/\b(?:tell (?:them|players|everyone)|say that|mention|explain)\s+(?:to\s+|that\s+)?([^.!?]{4,90})/i);
  if (tellMatch) {
    sharedFact = tellMatch[1].trim();
  }

  return { role, sharedFact, secretOrCode, warnTopic };
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one', 'our',
  'out', 'day', 'get', 'has', 'him', 'his', 'how', 'man', 'new', 'now', 'old', 'see', 'two', 'who',
  'boy', 'did', 'its', 'let', 'put', 'say', 'she', 'too', 'use', 'that', 'with', 'have', 'this',
  'will', 'your', 'from', 'they', 'know', 'want', 'been', 'good', 'much', 'some', 'time', 'very',
  'when', 'come', 'here', 'just', 'like', 'long', 'make', 'many', 'more', 'only', 'over', 'such',
  'take', 'than', 'them', 'well', 'were', 'what', 'there', 'where', 'which', 'about', 'could',
]);

function extractTopicKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function formatReadableElementList(counts: Record<string, number>, maxItems = 6): string {
  const skip = new Set(['spawn', 'ground', 'grass']);
  const entries = Object.entries(counts)
    .filter(([k, v]) => v > 0 && !skip.has(k))
    .sort((a, b) => b[1] - a[1]);

  if (entries.length === 0) return '';
  const parts: string[] = [];
  for (const [type, count] of entries.slice(0, maxItems)) {
    const info = ELEMENT_FRIENDLY_NAMES[type];
    const label = info
      ? count === 1
        ? info.singular
        : info.plural
      : type.replace(/_/g, ' ');
    parts.push(`${count} ${label}`);
  }
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

export function generateNpcChatReply(ctx: NpcChatContext): NpcChatReplyResult {
  const npcName = stripEmojisLocal(ctx.npcName || 'Alex').slice(0, 32) || 'Alex';
  const customPrompt = stripEmojisLocal(ctx.npcPrompt || '').slice(0, 360);
  const persona = interpretNpcPersona(customPrompt);
  const userMsg = stripEmojisLocal(ctx.playerMessage || '').trim();
  const isInitialGreeting = !userMsg || userMsg === '__greeting__';
  const lower = isInitialGreeting ? '' : userMsg.toLowerCase();
  const playerName = stripEmojisLocal(ctx.playerName || 'friend').slice(0, 28) || 'friend';
  const mapTitle = stripEmojisLocal(ctx.mapTitle || 'this course').slice(0, 48) || 'this course';
  const mapTheme = stripEmojisLocal(ctx.mapTheme || 'Grassland');
  const mapDiff = stripEmojisLocal(ctx.mapDifficulty || 'Normal');
  const coinsCollected = Math.max(0, Number(ctx.coinsCollected || 0));
  const coinsTotal = Math.max(0, Number(ctx.coinsTotal || 0));
  const deaths = Math.max(0, Number(ctx.deaths || 0));
  const elapsedSec = Math.max(0, Number(ctx.elapsedSec || 0));
  const mechanics = Array.isArray(ctx.nearbyMechanics) ? ctx.nearbyMechanics : [];
  const summary = ctx.mapSummary || {};
  const counts = summary.elementCounts || {};
  const remainingCoins = Math.max(0, coinsTotal - coinsCollected);
  const history = Array.isArray(ctx.history) ? ctx.history : [];
  const pastNpcReplies = history.filter((h) => h.role === 'npc').map((h) => h.text.trim());
  const pastUserMsgs = history.filter((h) => h.role === 'user').map((h) => h.text.trim());
  const lastNpcReply = pastNpcReplies[pastNpcReplies.length - 1] || '';
  const turnCount = history.length;

  const pickFresh = (options: string[]): string => {
    if (options.length === 0) return '';
    const unused = options.filter((opt) => !pastNpcReplies.some((prev) => prev.toLowerCase() === opt.trim().toLowerCase()));
    const pool = unused.length > 0 ? unused : options;
    const idx = Math.abs(hashSeed(`${npcName}|${userMsg}|${turnCount}|${Date.now() % 97}`)) % pool.length;
    return pool[idx];
  };

  const safeText = (raw: string): string => {
    const clean = stripEmojisLocal(raw)
      .replace(/\bbad guys\b/gi, 'enemies')
      .replace(/\bbad guy\b/gi, 'enemy')
      .replace(/\bguys\b/gi, 'everyone')
      .replace(/\bguy\b/gi, 'person');
    return censorMapTitleForDisplay(clean).replace(/\s+/g, ' ').trim();
  };

  const buildMapDescription = (focusAheadOnly = false): string => {
    const goalPart =
      summary.goalDirection && summary.goalDistanceBlocks !== undefined
        ? `${counts.coinvault ? 'the coin vault' : 'the finish flag'} is ${summary.goalDistanceBlocks > 0 ? `about ${summary.goalDistanceBlocks} blocks ` : ''}${summary.goalDirection}`
        : counts.coinvault
        ? 'the goal is a coin vault once you collect all coins'
        : 'there is a finish flag waiting at the end';

    if (focusAheadOnly && Array.isArray(summary.aheadElements) && summary.aheadElements.length > 0) {
      const aheadNames = summary.aheadElements
        .filter((t) => !['ground', 'grass', 'spawn'].includes(t))
        .slice(0, 6)
        .map((t) => ELEMENT_FRIENDLY_NAMES[t]?.plural || t.replace(/_/g, ' '));
      if (aheadNames.length > 0) {
        const unique = Array.from(new Set(aheadNames));
        const list =
          unique.length === 1
            ? unique[0]
            : unique.length === 2
            ? `${unique[0]} and ${unique[1]}`
            : `${unique.slice(0, -1).join(', ')}, and ${unique[unique.length - 1]}`;
        return `Looking ahead from here in ${mapTitle}, I see ${list}, and ${goalPart}.`;
      }
    }

    const inventory = formatReadableElementList(counts, 7);
    const groundCount = (counts.ground || 0) + (counts.grass || 0) + (counts.platform || 0);
    const descBit = summary.description ? ` The creator described it as "${stripEmojisLocal(summary.description).slice(0, 80)}".` : '';
    const modeLabel =
      summary.gameMode && summary.gameMode !== 'classic'
        ? `${summary.gameMode.replace(/_/g, ' ')} mode`
        : `${mapDiff.toLowerCase()} ${mapTheme.toLowerCase()} level`;

    if (inventory) {
      return `${mapTitle} is a ${modeLabel} with ${inventory}${groundCount > 0 ? `, plus ${groundCount} ground and platform blocks` : ''}.${descBit} From where we're standing, ${goalPart}.`;
    }
    if (groundCount > 0) {
      return `${mapTitle} is a clean ${modeLabel} built mostly with ${groundCount} ground and platform blocks right now, and ${goalPart}.${descBit}`;
    }
    return `We're in ${mapTitle}, a ${modeLabel}. ${descBit} Head toward the goal — ${goalPart}.`;
  };

  let reply = '';

  // 1. Initial opening greeting when player first walks up & opens chat
  if (isInitialGreeting) {
    const aheadPreview = Array.isArray(summary.aheadElements)
      ? summary.aheadElements.filter((t) => !['ground', 'grass', 'spawn', 'flag'].includes(t)).slice(0, 2)
      : [];
    const aheadHint =
      aheadPreview.length > 0
        ? `Watch out for ${aheadPreview.map((t) => ELEMENT_FRIENDLY_NAMES[t]?.plural || t.replace(/_/g, ' ')).join(' and ')} ahead!`
        : '';

    if (persona.role === 'guide') {
      reply = pickFresh([
        `Hey ${playerName}! I'm ${npcName} — if you want to know what's in ${mapTitle}, where to go, or how anything works, just ask.`,
        `Welcome to ${mapTitle}, ${playerName}! Ask me what's ahead, where the finish is, or anything else you're curious about.`,
      ]);
    } else if (persona.role === 'guard') {
      reply = `Hold up, ${playerName}. ${aheadHint || `Stay sharp through ${mapTitle} — ask if you need the layout.`}`;
    } else if (persona.role === 'racer') {
      reply = `Yo ${playerName}! Ready to move fast in ${mapTitle}? ${aheadHint || 'Ask me where the finish is if you want the fastest line.'}`;
    } else if (persona.sharedFact) {
      reply = `Hey ${playerName}! Good to see you in ${mapTitle}. Just so you know, ${persona.sharedFact}. What's on your mind?`;
    } else if (deaths >= 4) {
      reply = `Rough stretch, ${playerName}? Take a breath — ask me about whatever's tripping you up ahead and we'll figure it out.`;
    } else if (coinsTotal > 0 && remainingCoins === 0) {
      reply = `Hey ${playerName}! Looks like you already grabbed all ${coinsTotal} coins in ${mapTitle}. Ready to head for the finish?`;
    } else {
      reply = pickFresh([
        `Hey ${playerName}! Good timing — what do you want to know or chat about?`,
        `Oh hey ${playerName}! Taking a quick breather in ${mapTitle}? Ask me anything.`,
        `Hey there ${playerName}! How's ${mapTitle} treating you so far?`,
      ]);
    }
    return {
      reply: safeText(reply),
      npcName,
      modelName: ctx.model?.stats.modelName || 'cubio-v3',
    };
  }

  // 2. Player says "hi" / "hello" AFTER already greeted — acknowledge naturally, never repeat the opening!
  if (/^(hi|hello|hey|heya|yo|sup|greetings|hiya|morning|evening|whats up|what's up|wassup)[!?. ]*$/i.test(lower)) {
    if (pastNpcReplies.length > 0) {
      reply = pickFresh([
        `Hey again, ${playerName}! What would you like to know — anything about ${mapTitle}, or just chatting?`,
        `Hey! I'm listening — ask me what's inside the map, a trivia or math question, or whatever's on your mind.`,
        `Hey ${playerName}! Ready when you are. Want a rundown of ${mapTitle} or got a question?`,
      ]);
    } else {
      reply = `Hey ${playerName}! Good to meet you — what can I help you with in ${mapTitle}?`;
    }
  }

  // 3. Math / Arithmetic calculations
  else if (evaluateSimpleMath(userMsg)) {
    const math = evaluateSimpleMath(userMsg)!;
    reply = `That works out to ${math.result} (${math.expr}).`;
  }

  // 4. General Real-World Knowledge & Unit Conversions
  else if (answerGeneralKnowledge(lower, userMsg)) {
    reply = answerGeneralKnowledge(lower, userMsg)!;
  }

  // 5. Interactive mini-requests (coin flip, dice, pick a number, rock paper scissors, riddle, fun fact)
  else if (/\b(flip a coin|heads or tails)\b/.test(lower)) {
    const side = hashSeed(`${userMsg}|${Date.now()}`) % 2 === 0 ? 'heads' : 'tails';
    reply = `I flipped one in my head — it landed on ${side}!`;
  } else if (/\b(roll a die|roll a dice|roll dice)\b/.test(lower)) {
    const roll = (Math.abs(hashSeed(`${userMsg}|${Date.now()}`)) % 6) + 1;
    reply = `Rolled a ${roll} for you!`;
  } else if (/\b(pick a number|random number|guess a number)\b/.test(lower)) {
    const num = (Math.abs(hashSeed(`${userMsg}|${Date.now()}`)) % 100) + 1;
    reply = `Let's go with ${num}!`;
  } else if (/\b(rock paper scissors|rock, paper, scissors)\b/.test(lower)) {
    const moves = ['rock', 'paper', 'scissors'];
    reply = `Alright — three, two, one... I throw ${moves[Math.abs(hashSeed(String(Date.now()))) % 3]}!`;
  } else if (/\b(riddle)\b/.test(lower)) {
    reply = pickFresh([
      `Here's one: What has keys but can't open any locks? A piano — or in my case, a keyboard.`,
      `Try this: The more of me you take, the more you leave behind. What am I? Footsteps.`,
    ]);
  } else if (/\b(fun fact|random fact|tell me a fact|interesting fact)\b/.test(lower)) {
    reply = pickFresh([
      `Fun fact: Honey never spoils — archaeologists have found 3,000-year-old jars of honey in Egyptian tombs that were still good.`,
      `Fun fact: A day on Venus is actually longer than a full year on Venus because it spins super slowly.`,
      `Fun fact: Sea otters hold hands while sleeping in the water so they don't drift apart.`,
    ]);
  }

  // 6. Time / Date questions
  else if (/\b(what time|current time|what day|today's date|what date|what year)\b/.test(lower)) {
    const now = new Date();
    if (/\b(day|date|year)\b/.test(lower)) {
      reply = `Today is ${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.`;
    } else {
      reply = `Right now it's ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}. And you've been on this run for ${Math.round(elapsedSec)} seconds.`;
    }
  }

  // 7. Memory recall / meta questions about conversation or player
  else if (/\b(what did i (just )?say|what did i ask|do you remember|repeat what i said)\b/.test(lower)) {
    const prevUser = pastUserMsgs.length >= 2 ? pastUserMsgs[pastUserMsgs.length - 2] : '';
    reply = prevUser
      ? `Right before this, you said "${prevUser}".`
      : `That was actually the first thing you asked me here!`;
  } else if (/\b(what is my name|what's my name|who am i)\b/.test(lower)) {
    reply = `You're ${playerName}!`;
  }

  // 8. Secret / code / lore check from creator prompt
  else if (/\b(secret|password|code|passcode|clue)\b/.test(lower)) {
    if (persona.secretOrCode) {
      reply = `Between us, the secret code is "${persona.secretOrCode}".`;
    } else if (persona.sharedFact) {
      reply = `No secret password here, though here's what I know: ${persona.sharedFact}.`;
    } else if (counts.starcoin || counts.chest || counts.portal) {
      reply = `No secret passcode, though keep an eye out for ${[
        counts.starcoin ? `${counts.starcoin} star coin${counts.starcoin > 1 ? 's' : ''}` : '',
        counts.chest ? `${counts.chest} chest${counts.chest > 1 ? 's' : ''}` : '',
        counts.portal ? `${counts.portal} warp portal${counts.portal > 1 ? 's' : ''}` : '',
      ].filter(Boolean).join(' and ')} tucked around ${mapTitle}!`;
    } else {
      reply = `No hidden code in ${mapTitle} that I know of — everything is out in the open.`;
    }
  }

  // 9. Map Contents / "what is in this map" / "what's ahead" / "describe the level"
  else if (
    /\b(what('?s| is) in (this|the) (map|level|course|game|world)|what does (this|the) (map|level) have|what is ahead|what('?s| is) ahead|what('?s| is) coming up|what('?s| is) behind|describe (this|the) (map|level)|tell me about (this|the) (map|level)|layout|overview|in this map)\b/.test(
      lower
    )
  ) {
    const focusAhead = /\b(ahead|coming up|front|next)\b/.test(lower);
    reply = buildMapDescription(focusAhead);
  }

  // 10. Creator / World Record / Difficulty / Theme / Signs / Other NPCs
  else if (/\b(who made|who built|who created|author|creator)\b/.test(lower)) {
    reply = summary.authorName
      ? `${mapTitle} was created by ${stripEmojisLocal(summary.authorName)}.`
      : `I'm not sure who originally built ${mapTitle} — I just hang out here!`;
  } else if (/\b(world record|fastest time|best time|record)\b/.test(lower)) {
    reply =
      summary.worldRecordSec && summary.worldRecordHolder
        ? `The current world record on ${mapTitle} is ${summary.worldRecordSec.toFixed(2)} seconds, held by ${stripEmojisLocal(summary.worldRecordHolder)}.`
        : `Nobody has set a world record on ${mapTitle} yet — you could be the first!`;
  } else if (/\b(what theme|what difficulty|how hard|what mode|game mode)\b/.test(lower)) {
    const modeStr = summary.gameMode ? summary.gameMode.replace(/_/g, ' ') : 'classic';
    reply = `${mapTitle} is set to ${mapDiff} difficulty in the ${mapTheme} theme, playing in ${modeStr} mode.`;
  } else if (/\b(sign|signs|signpost).*(say|read|written)|\bwhat do the signs say\b/.test(lower)) {
    if (summary.signTexts && summary.signTexts.length > 0) {
      reply = `There ${summary.signTexts.length === 1 ? 'is a sign' : `are ${summary.signTexts.length} signs`} here reading: "${summary.signTexts.slice(0, 3).join('" and "')}".`;
    } else {
      reply = `I don't see any written signs placed in ${mapTitle} right now.`;
    }
  } else if (/\b(who else|other npc|anyone else|other people|other person)\b/.test(lower)) {
    if (summary.otherNpcNames && summary.otherNpcNames.length > 0) {
      reply = `Yeah, ${summary.otherNpcNames.join(', ')} ${summary.otherNpcNames.length === 1 ? 'is' : 'are'} also hanging around ${mapTitle}!`;
    } else {
      reply = `It's just me here in ${mapTitle} right now.`;
    }
  }

  // 11. Specific existence / count / location question ("how many X", "are there any X", "where is X")
  else if (
    /\b(how many|are there|is there|do you see|any|where is|where are|where'?s)\b/.test(lower) &&
    NOUN_TO_ELEMENT_TYPES.some((item) => item.patterns.test(lower))
  ) {
    const matched = NOUN_TO_ELEMENT_TYPES.find((item) => item.patterns.test(lower))!;
    if (matched.label === 'the finish goal') {
      if (summary.goalDirection) {
        const distBit =
          summary.goalDistanceBlocks !== undefined && summary.goalDistanceBlocks > 0
            ? `about ${summary.goalDistanceBlocks} blocks `
            : '';
        reply = `Head ${summary.goalDirection} — ${counts.coinvault ? 'the coin vault' : 'the finish flag'} is ${distBit}from here.`;
      } else {
        reply = `Keep pushing forward — the finish is waiting near the end of ${mapTitle}.`;
      }
    } else {
      const total = matched.types.reduce((sum, t) => sum + (counts[t] || 0), 0);
      const isAhead = (summary.aheadElements || []).some((t) => matched.types.includes(t));
      const isBehind = (summary.behindElements || []).some((t) => matched.types.includes(t));
      if (matched.types.includes('coin') && coinsTotal > 0) {
        reply =
          remainingCoins === 0
            ? `There were ${coinsTotal} coins in ${mapTitle}, and you've already collected every single one!`
            : `There are ${coinsTotal} coins total in ${mapTitle} — you've grabbed ${coinsCollected}, so ${remainingCoins} left to find.`;
      } else if (total > 0) {
        const dirNote =
          isAhead && isBehind
            ? 'both ahead and back behind you'
            : isAhead
            ? 'up ahead from here'
            : isBehind
            ? 'back behind you'
            : 'placed around the level';
        reply = `Yes, I count ${total} ${matched.label} in ${mapTitle}, ${dirNote}.`;
      } else {
        reply = `Nope, there aren't any ${matched.label} in ${mapTitle}.`;
      }
    }
  }

  // 12. Navigation / direction questions
  else if (/\b(where do i go|which way|where to go|lost|direction|how do i get out|where is the end|where is the exit)\b/.test(lower)) {
    const dir = summary.goalDirection || 'to the right';
    const dist =
      summary.goalDistanceBlocks && summary.goalDistanceBlocks > 0
        ? ` (about ${summary.goalDistanceBlocks} blocks away)`
        : '';
    const cpNote = summary.nearestCheckpointDirection
      ? ` There's also a checkpoint ${summary.nearestCheckpointDirection} if you want to save your spot.`
      : '';
    reply = `Keep heading ${dir}${dist} toward ${counts.coinvault ? 'the coin vault' : 'the finish flag'}.${cpNote}`;
  }

  // 13. Mechanic Explanation ("what does X do", "how does X work", "what is a X")
  else if (
    /\b(what is a|what's a|what are|what does|how do|how does|explain|tell me about)\b/.test(lower) &&
    MECHANIC_EXPLANATIONS.some((m) => m.keys.some((k) => lower.includes(k)))
  ) {
    const mech = MECHANIC_EXPLANATIONS.find((m) => m.keys.some((k) => lower.includes(k)))!;
    const presentCount = mech.type ? counts[mech.type] || 0 : -1;
    const mapPresenceNote =
      presentCount > 0
        ? ` There ${presentCount === 1 ? 'is 1' : `are ${presentCount}`} in ${mapTitle} right now.`
        : presentCount === 0
        ? ` None of those are in ${mapTitle}, though.`
        : '';
    reply = `${mech.explanation}${mapPresenceNote}`;
  }

  // 14. Identity & personality questions
  else if (/\b(who are you|your name|what are you|are you real|are you human|are you a person|are you a bot|are you an ai|robot)\b/.test(lower)) {
    const roleDesc =
      persona.role === 'guide'
        ? `I'm ${npcName}, and I know ${mapTitle} inside and out if you need directions or tips.`
        : `I'm ${npcName}, hanging out in ${mapTitle} and always down to talk or help you scout the course.`;
    reply = persona.sharedFact ? `${roleDesc} Also, ${persona.sharedFact}.` : roleDesc;
  } else if (/\b(how are you|how's it going|how are ya|how you doing|hows it going)\b/.test(lower)) {
    reply = pickFresh([
      `I'm doing great, ${playerName}! Hanging out here in ${mapTitle} and keeping an eye on things. How's your run going?`,
      `Pretty solid! Taking in the ${mapTheme.toLowerCase()} scenery. What's on your mind?`,
    ]);
  }

  // 15. Stats / progress / time / deaths
  else if (/\b(stat|stats|death|deaths|how long|my time|score|progress|how am i doing)\b/.test(lower)) {
    const mins = Math.floor(elapsedSec / 60);
    const secs = Math.round(elapsedSec % 60);
    const timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs} seconds`;
    reply =
      deaths === 0
        ? `You're ${timeStr} into ${mapTitle} with zero falls${coinsTotal > 0 ? ` and ${coinsCollected} of ${coinsTotal} coins` : ''} — super clean run!`
        : `You're at ${timeStr} with ${deaths} ${deaths === 1 ? 'fall' : 'falls'}${coinsTotal > 0 ? ` and ${coinsCollected} of ${coinsTotal} coins` : ''}. Keep going!`;
  }

  // 16. Help / tips / how do I beat this — grounded in real obstacles present in THIS map
  else if (/\b(stuck|keep dying|too hard|help|tip|hint|beat|win|advice|teach me)\b/.test(lower)) {
    const realTips: string[] = [];
    const presentTypes = new Set([...Object.keys(counts).filter((k) => counts[k] > 0), ...mechanics]);
    if (presentTypes.has('exp_giant_3x') || presentTypes.has('exp_phase') || presentTypes.has('exp_enemy_morph')) {
      realTips.push(`Grab the nearby expansion powerups — 3x Giant crushes enemies, Phase Ghost walks right past spikes, and Enemy Morph hides you from foes.`);
    }
    if (presentTypes.has('car_train')) {
      realTips.push(`When the crossing signal flashes and you hear the train horn, jump onto high ground or wait for the track to clear.`);
    }
    if (['npc_car', 'car_truck', 'car_sportscar', 'car_bus'].some((t) => presentTypes.has(t))) {
      realTips.push(`You can hop onto the roofs of passing cars and buses to ride across wide gaps.`);
    }
    if (presentTypes.has('door') || presentTypes.has('lockeddoor')) {
      realTips.push(`Press E next to doors to open or warp through them (grab a matching key first for locked ones).`);
    }
    if (presentTypes.has('spring')) {
      realTips.push(`Hold Jump when hitting a spring pad so you launch as high as possible.`);
    }
    if (presentTypes.has('gravityflip')) {
      realTips.push(`Ease off movement right after hitting a gravity flip so you land smoothly on the ceiling.`);
    }
    if (presentTypes.has('spike') || presentTypes.has('sawblade') || presentTypes.has('lava')) {
      realTips.push(`Take the hazards one jump at a time — shorter taps on Jump give you much cleaner landings.`);
    }
    if (persona.warnTopic) {
      realTips.unshift(`Keep an eye out for ${persona.warnTopic}.`);
    }
    if (realTips.length > 0) {
      reply = realTips.slice(0, 2).join(' ');
    } else {
      const dir = summary.goalDirection || 'to the right';
      reply = `${mapTitle} doesn't have heavy traps right now — just follow the platforms ${dir} toward the goal, and tap Jump lightly for tight landings.`;
    }
  }

  // 17. Community / trained corpus questions
  else if (/\b(how many maps|how many players|how many users|popular theme|other maps|community)\b/.test(lower)) {
    const stats = ctx.model?.stats;
    if (stats && stats.totalMapsCount > 0) {
      const topThemes = stats.preferredThemes.slice(0, 3).join(', ') || 'Grassland';
      const sample = stats.sampleMapTitles.slice(0, 3).join('", "');
      reply = `Across Cubio right now there are ${stats.totalMapsCount} maps and ${stats.usersAnalyzedCount} players! Popular themes lately are ${topThemes}${sample ? `, with courses like "${sample}"` : ''}.`;
    } else {
      reply = `There are always new community levels popping up in Cubio — from quick ${mapTheme.toLowerCase()} runs to custom plugin adventures.`;
    }
  }

  // 18. Emotions, casual reactions & banter (no parroting!)
  else if (/^(lol|lmao|haha|hahaha|hehe|cool|nice|awesome|sweet|wow|woah|whoa|oof|rip|bruh|gg|neat|sick|dope)[!?. ]*$/i.test(lower)) {
    reply = pickFresh([
      `Right? There's still plenty more up ahead too.`,
      `Haha yeah — wait till you reach the finish!`,
      `Good energy. Keep that momentum going!`,
    ]);
  } else if (/\b(bored|boring|tired|sleepy|sad|angry|mad|annoyed|frustrated|rage|hate this)\b/.test(lower)) {
    reply = pickFresh([
      `Take a second to reset — tough stretches feel way easier after a short breather. Want me to scout what's coming up next so nothing surprises you?`,
      `I hear you. If you're stuck or just looking for something new, keep an eye out for upper platforms or secret routes up ahead.`,
    ]);
  }

  // 19. Short follow-up questions ("why", "how", "tell me more", "what else", "yes", "no") using last NPC message!
  else if (/^(why|how|where|what else|tell me more|explain|more|and\??|really\??|yes|yeah|yep|sure|ok|okay|nope|no)[!?. ]*$/i.test(lower)) {
    const prevLower = lastNpcReply.toLowerCase();
    if (/^(no|nope)\b/.test(lower)) {
      reply = `No worries! Let me know whenever you want to chat or check what's ahead.`;
    } else if (/^(yes|yeah|yep|sure|ok|okay)\b/.test(lower)) {
      if (prevLower.includes('rundown') || prevLower.includes('what\'s ahead') || prevLower.includes('layout') || prevLower.includes('scout')) {
        reply = buildMapDescription(true);
      } else if (prevLower.includes('tip') || prevLower.includes('help') || prevLower.includes('goal')) {
        reply = buildMapDescription(false);
      } else {
        reply = `Cool — just say what you want to check! I can scout what's ahead in ${mapTitle}, point to the goal, or answer questions.`;
      }
    } else if (prevLower.includes('coin')) {
      reply = remainingCoins > 0
        ? `Check high platforms or off-path ledges — ${remainingCoins} ${remainingCoins === 1 ? 'coin is' : 'coins are'} still waiting out there.`
        : `You grabbed all of them! Just head ${summary.goalDirection || 'toward the goal'} to clear the level.`;
    } else if (prevLower.includes('flag') || prevLower.includes('vault') || prevLower.includes('finish')) {
      reply = buildMapDescription(true);
    } else if (lastNpcReply) {
      reply = buildMapDescription(false);
    } else {
      reply = `Ask me what you're curious about — like what's ahead in ${mapTitle}, how a powerup works, or a quick trivia question.`;
    }
  }

  // 20. Jokes
  else if (/\b(joke|funny|make me laugh)\b/.test(lower)) {
    reply = pickFresh([
      `Why did the square bring a spring pad to lunch? Wanted to bounce before the bill showed up.`,
      `How many tries does it take to clear a ${mapDiff.toLowerCase()} jump? Just one more, every single time.`,
      `Why do platformer explorers never get lost? They always check the flag first.`,
    ]);
  }

  // 21. Favorite / Preferences
  else if (/\b(favorite color|favourite color)\b/.test(lower)) {
    reply = `Honestly a deep glass blue looks super clean, especially against ${mapTheme} skies.`;
  } else if (/\b(do you like|favorite|favourite|what do you think of)\b/.test(lower)) {
    reply = pickFresh([
      `I'm pretty easygoing — ${mapTheme.toLowerCase()} courses like ${mapTitle} have a great vibe when everything flows smoothly.`,
      `Honestly, I'm a big fan of clean jumps and clever shortcuts. What kind of levels do you enjoy building or playing?`,
    ]);
  }

  // 22. Goodbye / thanks
  else if (/\b(bye|goodbye|later|thanks|thank you|thx|cya|see ya)\b/.test(lower)) {
    reply = pickFresh([
      `Anytime, ${playerName}! Go crush the rest of ${mapTitle}!`,
      `You got it — swing by again whenever you want to chat.`,
    ]);
  }

  // 23. Direct mechanic match anywhere or honest, zero-echo intelligent response
  else {
    const matchedMech = MECHANIC_EXPLANATIONS.find((m) => m.keys.some((k) => lower.includes(k)));
    if (matchedMech) {
      reply = matchedMech.explanation;
    } else if (customPrompt && extractTopicKeywords(userMsg).some((kw) => customPrompt.toLowerCase().includes(kw))) {
      reply = persona.sharedFact
        ? `Yeah — ${persona.sharedFact}.`
        : `${customPrompt}. Anything else you want to ask about ${mapTitle}?`;
    } else if (/\b(can you|are you able to|what can you do)\b/.test(lower)) {
      reply = `I know ${mapTitle} inside and out, how every block, vehicle, enemy, and expansion powerup works, plus quick math, unit conversions, science trivia, and run tips.`;
    } else {
      const aheadItem = Array.isArray(summary.aheadElements)
        ? summary.aheadElements
            .filter((t) => !['ground', 'grass', 'spawn', 'flag'].includes(t))
            .map((t) => ELEMENT_FRIENDLY_NAMES[t]?.plural || t.replace(/_/g, ' '))[0]
        : '';
      const dirHint = summary.goalDirection || 'ahead to the right';
      reply = pickFresh([
        `I don't know that specific thing offhand, ${playerName}! I can tell you ${aheadItem ? `there are ${aheadItem} coming up in ${mapTitle}` : `the finish is ${dirHint}`}, or help with math, trivia, and course mechanics.`,
        `Drawing a blank on that one, sorry! Want a breakdown of ${mapTitle}, tips for what's ahead, or a science or math question instead?`,
        `Hmm, not totally sure on that — if it's about ${mapTitle}, powerups, math, or trivia though, ask away.`,
      ]);
    }
  }

  return {
    reply: safeText(reply),
    npcName,
    modelName: ctx.model?.stats.modelName || 'cubio-v3',
  };
}
