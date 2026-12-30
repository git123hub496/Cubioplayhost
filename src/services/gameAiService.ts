import {
  CustomAddonColor,
  CustomAddonElement,
  CustomTheme,
  DifficultyType,
  GameMap,
  LevelElement,
  MapGameMode,
  PluginCanvasShape,
  PluginWordBlock,
  PublishedAddon,
  ThemeType,
} from '../types';
import {
  fetchAllExploreMaps,
  generateMapId,
  getCachedExploreMaps,
  getCurrentUsername,
  getLocalMaps,
  getMyCreatorId,
  saveLocalMap,
} from './mapStorage';
import { DEFAULT_MAPS } from './defaultMaps';
import { getPaperWhiteLevels } from './paperWhiteCampaign';
import { getRetroLevels } from './retroCampaign';
import {
  installAddon,
  isAddonEnabled,
  publishCommunityAddon,
  toggleAddonEnabled,
} from './addonService';
import { incrementProfileStat } from './profileService';
import {
  type CorpusMapInput,
  type CorpusUserSummary,
  type SelectedAddonSpec,
  type StitchMapCandidateMeta,
  type StitchSequencePlanResult,
  type TrainedCorpusModel,
  generateInHouseMap,
  generateInHousePlugin,
  generateNpcChatReply,
  normalizeStorageTrainingContext,
  planProjectStitchWithCubioAi,
  stripEmojisLocal,
  trainInHouseModel,
} from './cubioAiEngine';
import {
  AI_LAB_UPDATED_EVENT,
  getAiLabTrainingSummary,
} from './aiLabService';

export type AiProviderId = 'gameai' | 'groq' | 'chatgpt';

export interface AiProviderInfo {
  id: AiProviderId;
  label: string;
  model: string;
  secretName: string;
  configured: boolean;
}

export interface GameAiTrainingStats {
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

export interface GameAiQuotaStatus {
  provider: AiProviderId;
  providerLabel: string;
  secretName: string;
  configured: boolean;
  model: string;
  status: 'ready' | 'rate_limited' | 'invalid' | 'missing';
  rpmUsed: number;
  rpmLimit: number;
  rpmRemaining: number;
  rpdUsed: number;
  rpdLimit: number;
  rpdRemaining: number;
  tpmUsed: number;
  tpmLimit: number;
  tpmRemaining: number;
  tokensToday: number;
  promptTokensToday: number;
  outputTokensToday: number;
  lastRunTokens: number;
  cooldownRemainingSec: number;
  lastErrorMessage: string | null;
  lastLatencyMs: number | null;
  lastCheckedAt: string;
  trainingStats?: GameAiTrainingStats | null;
  providers?: Record<AiProviderId, AiProviderInfo>;
}

const PROVIDER_STORAGE_KEY = 'cag_gameai_provider';
let staticApiUnavailableDetected = false;
let cachedBrowserCorpus: TrainedCorpusModel | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener(AI_LAB_UPDATED_EVENT, () => {
    cachedBrowserCorpus = null;
  });
}

function isKnownStaticOnlyHost(): boolean {
  if (typeof window === 'undefined') return false;
  const configuredBase = String(
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || ''
  ).trim();
  if (configuredBase) return false;
  const host = window.location.hostname.toLowerCase();
  if (host.endsWith('.github.io')) return true;
  if (host === 'cubioplay.com' || host === 'www.cubioplay.com') {
    // GitHub Pages custom domain unless server API previously responded OK
    return staticApiUnavailableDetected;
  }
  return staticApiUnavailableDetected;
}

function getAiApiUrl(routePath: string): string {
  const configuredBase = String(
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || ''
  )
    .trim()
    .replace(/\/$/, '');
  return configuredBase ? `${configuredBase}${routePath}` : routePath;
}

async function tryFetchAiBackend(
  routePath: string,
  init: RequestInit,
  timeoutMs = 5500
): Promise<Record<string, any> | null> {
  if (isKnownStaticOnlyHost()) {
    return null;
  }
  try {
    const controller = new AbortController();
    const timer =
      typeof window !== 'undefined' ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
    const res = await fetch(getAiApiUrl(routePath), {
      ...init,
      signal: controller.signal,
    });
    if (timer !== null && typeof window !== 'undefined') {
      window.clearTimeout(timer);
    }

    if (res.status === 404 || res.status === 405) {
      staticApiUnavailableDetected = true;
      return null;
    }
    if (!res.ok) {
      // Fall back to in-browser engine on server unavailability
      if (res.status >= 500) return null;
      const errJson = await res.json().catch(() => null);
      if (res.status === 400 && errJson?.error) {
        throw new Error(String(errJson.error));
      }
      return null;
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json') && contentType.includes('text/html')) {
      staticApiUnavailableDetected = true;
      return null;
    }
    const json = await res.json().catch(() => null);
    return json && typeof json === 'object' ? (json as Record<string, any>) : null;
  } catch (err: any) {
    if (err instanceof Error && !/abort|fetch|network|failed/i.test(err.message)) {
      throw err;
    }
    return null;
  }
}

export function getSavedAiProvider(): AiProviderId {
  return 'gameai';
}

export function saveAiProvider(_provider: AiProviderId): void {
  try {
    localStorage.setItem(PROVIDER_STORAGE_KEY, 'gameai');
  } catch {}
}

export function resetAiProvider(): AiProviderId {
  saveAiProvider('gameai');
  return 'gameai';
}

export function collectStorageTrainingContext(): Record<string, any> {
  const context: Record<string, any> = {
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
  };

  try {
    if (typeof localStorage === 'undefined') return context;
    context.storageKeysCount = localStorage.length;
    let totalBytes = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const v = localStorage.getItem(k) || '';
      totalBytes += (k.length + v.length) * 2;
    }
    context.storageBytes = totalBytes;

    // 1. Local Maps stored in browser storage
    const rawMaps = localStorage.getItem('cag_local_saved_maps');
    if (rawMaps) {
      const parsed = JSON.parse(rawMaps);
      if (Array.isArray(parsed)) {
        context.localMapsCount = parsed.length;
        context.localMaps = parsed.slice(0, 14).map((m: any) => ({
          id: typeof m?.id === 'string' ? m.id : undefined,
          title: typeof m?.title === 'string' ? m.title.slice(0, 50) : 'Local Map',
          theme: typeof m?.theme === 'string' ? m.theme.slice(0, 32) : 'Grassland',
          difficulty: typeof m?.difficulty === 'string' ? m.difficulty : 'Normal',
          gameMode: typeof m?.gameMode === 'string' ? m.gameMode : 'classic',
          elements: Array.isArray(m?.elements)
            ? m.elements.slice(0, 100).map((e: any) => ({
                type: String(e?.type || ''),
                x: Math.round(Number(e?.x || 0)),
                y: Math.round(Number(e?.y || 0)),
                width: Math.round(Number(e?.width || 32)),
                height: Math.round(Number(e?.height || 32)),
                ...(e?.spikeDir ? { spikeDir: e.spikeDir } : {}),
                ...(e?.portalChannel ? { portalChannel: e.portalChannel } : {}),
                ...(e?.moveAxis ? { moveAxis: e.moveAxis } : {}),
                ...(e?.moveRange ? { moveRange: e.moveRange } : {}),
                ...(e?.keyColor ? { keyColor: e.keyColor } : {}),
              }))
            : [],
        }));
      }
    }

    // 2. Local Worlds stored in browser storage
    const rawWorlds = localStorage.getItem('cag_local_worlds');
    if (rawWorlds) {
      const parsed = JSON.parse(rawWorlds);
      if (Array.isArray(parsed)) {
        context.localWorldsCount = parsed.length;
        const themeSet = new Set<string>();
        parsed.forEach((w: any) => {
          if (typeof w?.theme === 'string' && w.theme.trim()) {
            themeSet.add(w.theme.trim());
          }
        });
        context.localWorldThemes = Array.from(themeSet).slice(0, 10);
      }
    }

    // 3. Add-ons & Plugins stored in browser storage
    const rawAddons = localStorage.getItem('cag_installed_addons_data');
    if (rawAddons) {
      const parsed = JSON.parse(rawAddons);
      if (Array.isArray(parsed)) context.localAddonsCount = parsed.length;
    }
    const rawLocalPlugins = localStorage.getItem('cag_local_plugins_data');
    if (rawLocalPlugins) {
      const parsed = JSON.parse(rawLocalPlugins);
      if (Array.isArray(parsed)) context.localPluginsCount = parsed.length;
    }
    const rawInstalledPlugins = localStorage.getItem('cag_installed_plugins_data');
    if (rawInstalledPlugins) {
      const parsed = JSON.parse(rawInstalledPlugins);
      if (Array.isArray(parsed)) context.installedPluginsCount = parsed.length;
    }

    // 4. Player preferences from local My Feed storage (strictly non-secret preference scores)
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('cag_my_feed_state_v1_')) continue;
      const rawFeed = localStorage.getItem(k);
      if (!rawFeed) continue;
      const feed = JSON.parse(rawFeed);
      if (feed && typeof feed === 'object') {
        if (feed.difficultyScores && typeof feed.difficultyScores === 'object') {
          const topDiff = Object.entries(feed.difficultyScores).sort(
            (a: any, b: any) => Number(b[1] || 0) - Number(a[1] || 0)
          )[0];
          if (topDiff && Number(topDiff[1]) > 0) {
            context.preferredDifficulty = String(topDiff[0]);
          }
        }
        if (feed.lengthScores && typeof feed.lengthScores === 'object') {
          const topLen = Object.entries(feed.lengthScores).sort(
            (a: any, b: any) => Number(b[1] || 0) - Number(a[1] || 0)
          )[0];
          if (topLen && Number(topLen[1]) > 0) {
            context.preferredLength = String(topLen[0]);
          }
        }
        if (feed.themeScores && typeof feed.themeScores === 'object') {
          context.preferredThemes = Object.entries(feed.themeScores)
            .filter((e: any) => Number(e[1] || 0) > 0)
            .sort((a: any, b: any) => Number(b[1] || 0) - Number(a[1] || 0))
            .slice(0, 6)
            .map((e: any) => String(e[0]));
        }
        if (feed.styleScores && typeof feed.styleScores === 'object') {
          context.preferredStyles = Object.entries(feed.styleScores)
            .filter((e: any) => Number(e[1] || 0) > 0)
            .sort((a: any, b: any) => Number(b[1] || 0) - Number(a[1] || 0))
            .slice(0, 4)
            .map((e: any) => String(e[0]));
        }
        break;
      }
    }
    // 5. Cubio AI Lab training data saved in localStorage
    const labSummary = getAiLabTrainingSummary();
    if (labSummary.trainedMapsCount > 0 || labSummary.totalGenerations > 0) {
      context.aiLab = {
        trainedMapsCount: labSummary.trainedMapsCount,
        beatenMapsCount: labSummary.beatenMapsCount,
        totalGenerations: labSummary.totalGenerations,
        totalEpisodes: labSummary.totalEpisodes,
        avgBestProgressPct: labSummary.avgBestProgressPct,
        beatenMapIds: labSummary.beatenMapIds,
        hardThemes: labSummary.hardThemes,
        deathHotspotsCount: labSummary.deathHotspotsCount,
        jumpSpotsCount: labSummary.jumpSpotsCount,
      };
    }
  } catch {}

  return context;
}

async function buildBrowserTrainedCorpus(forceRefresh = false): Promise<TrainedCorpusModel> {
  if (!forceRefresh && cachedBrowserCorpus && Date.now() - cachedBrowserCorpus.fetchedAt < 60_000) {
    return cachedBrowserCorpus;
  }

  let exploreMaps = getCachedExploreMaps();
  if (exploreMaps.length === 0 || forceRefresh) {
    try {
      exploreMaps = await Promise.race<GameMap[]>([
        fetchAllExploreMaps(false),
        new Promise<GameMap[]>((resolve) => {
          window.setTimeout(() => resolve(exploreMaps), 2200);
        }),
      ]);
    } catch {}
  }

  const localMaps = getLocalMaps();
  const paperSample = getPaperWhiteLevels().filter((_, idx) => idx % 4 === 0);
  const retroSample = getRetroLevels().filter((_, idx) => idx % 2 === 0);
  const seenIds = new Set<string>();
  const combinedSource: GameMap[] = [];
  for (const m of [...exploreMaps, ...localMaps, ...DEFAULT_MAPS, ...paperSample, ...retroSample]) {
    if (m && m.id && !seenIds.has(m.id)) {
      seenIds.add(m.id);
      combinedSource.push(m);
    }
  }

  const corpusMaps: CorpusMapInput[] = combinedSource.slice(0, 260).map((m) => {
    const els = Array.isArray(m.elements) ? m.elements : [];
    const sp = els.find((e) => e.type === 'spawn');
    const gl = els.find((e) => e.type === 'flag' || e.type === 'coinvault');
    return {
      id: m.id,
      title: stripEmojisLocal(m.title || 'Map'),
      description: stripEmojisLocal(m.description || ''),
      theme: String(m.theme || 'Grassland'),
      difficulty: String(m.difficulty || 'Normal'),
      gameMode: String(m.gameMode || 'classic'),
      verified: Boolean(m.verified),
      isAiGenerated: Boolean(m.isAiGenerated),
      playCount: Number(m.playCount || 0),
      clearCount: Number(m.clearCount || 0),
      likesCount: Number(m.likesCount || 0),
      createdAt: String(m.createdAt || ''),
      elements: els.map((e) => ({ ...e })),
      span: sp && gl ? Math.abs(Math.round(Number(gl.x || 0) - Number(sp.x || 0))) : 900,
      source: m.localOnly ? ('storage' as const) : ('cloud' as const),
    };
  });

  // Summarize unique creators & player stats strictly from non-secret maps/profile cache
  const uniqueAuthors = new Set<string>();
  let totalClears = 0;
  for (const m of combinedSource) {
    if (m.authorName) uniqueAuthors.add(m.authorName);
    totalClears += Math.max(0, Number(m.clearCount || 0));
  }

  const usersSummary: CorpusUserSummary = {
    usersAnalyzed: Math.max(1, uniqueAuthors.size),
    profilesCount: Math.max(1, uniqueAuthors.size),
    accountsCount: Math.max(1, uniqueAuthors.size),
    publicUsersCount: Math.max(1, uniqueAuthors.size),
    totalClears,
    totalMapsCreated: combinedSource.length,
    totalAddonsCreated: 0,
    totalPartiesPlayed: 0,
    topCreators: Array.from(uniqueAuthors)
      .slice(0, 8)
      .map((name) => ({ name, mapsCreated: 1, mapsCleared: 1 })),
  };

  const storageCtx = normalizeStorageTrainingContext(collectStorageTrainingContext());
  cachedBrowserCorpus = trainInHouseModel(corpusMaps, usersSummary, storageCtx);
  return cachedBrowserCorpus;
}

function buildStaticQuotaSnapshot(stats: GameAiTrainingStats): GameAiQuotaStatus {
  return {
    provider: 'gameai',
    providerLabel: 'CUBIO.AI',
    secretName: 'IN_HOUSE_CORPUS',
    configured: true,
    model: stats.modelName || 'cubio-v3',
    status: 'ready',
    rpmUsed: 1,
    rpmLimit: 120,
    rpmRemaining: 119,
    rpdUsed: 1,
    rpdLimit: 10000,
    rpdRemaining: 9999,
    tpmUsed: 0,
    tpmLimit: 1000000,
    tpmRemaining: 1000000,
    tokensToday: 0,
    promptTokensToday: 0,
    outputTokensToday: 0,
    lastRunTokens: 0,
    cooldownRemainingSec: 0,
    lastErrorMessage: null,
    lastLatencyMs: 24,
    lastCheckedAt: new Date().toISOString(),
    trainingStats: stats,
    providers: {
      gameai: {
        id: 'gameai',
        label: 'CUBIO.AI',
        model: stats.modelName || 'cubio-v3',
        secretName: 'IN_HOUSE_CORPUS',
        configured: true,
      },
      groq: { id: 'groq', label: 'CUBIO.AI', model: 'cubio-v3', secretName: 'IN_HOUSE_CORPUS', configured: true },
      chatgpt: { id: 'chatgpt', label: 'CUBIO.AI', model: 'cubio-v3', secretName: 'IN_HOUSE_CORPUS', configured: true },
    },
  };
}

export async function fetchGameAiTrainingStats(
  refresh = false
): Promise<GameAiTrainingStats | null> {
  const remote = await tryFetchAiBackend(
    '/api/cubio-ai/training-stats',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        refresh,
        storageContext: collectStorageTrainingContext(),
      }),
    },
    3500
  );
  if (remote && remote.modelName) {
    return remote as unknown as GameAiTrainingStats;
  }

  // Browser / GitHub Pages / cubioplay.com fallback
  const corpus = await buildBrowserTrainedCorpus(refresh);
  return corpus.stats as GameAiTrainingStats;
}

export async function fetchGameAiQuotaStatus(
  probe = false,
  provider: AiProviderId = getSavedAiProvider()
): Promise<GameAiQuotaStatus | null> {
  const params = new URLSearchParams();
  params.set('provider', provider);
  if (probe) params.set('probe', 'true');
  const remote = await tryFetchAiBackend(`/api/cubio-ai/quota?${params.toString()}`, { method: 'GET' }, 3000);
  if (remote && remote.provider) {
    return remote as unknown as GameAiQuotaStatus;
  }

  const corpus = await buildBrowserTrainedCorpus(probe);
  return buildStaticQuotaSnapshot(corpus.stats as GameAiTrainingStats);
}

export interface GameAiGenerateParams {
  prompt: string;
  theme: ThemeType | 'Auto' | 'Custom';
  difficulty: DifficultyType | 'Auto';
  gameMode?: MapGameMode | 'Auto';
  timeLimitSec?: number;
  selectedAddons: PublishedAddon[];
  allowCustomProps?: boolean;
  customTheme?: CustomTheme;
}

export interface GameAiGenerateResult {
  map: GameMap;
  customObjects: CustomAddonElement[];
  customTheme?: CustomTheme;
  customColors: CustomAddonColor[];
}

function hydrateAiPayloadToGenerateResult(params: {
  payload: Record<string, any>;
  trimmedPrompt: string;
  selectedAddons: PublishedAddon[];
  customThemeFallback?: CustomTheme;
}): GameAiGenerateResult {
  const { payload, trimmedPrompt, selectedAddons, customThemeFallback } = params;

  type AiCodedObjectEntry = CustomAddonElement & {
    blocks?: PluginWordBlock[];
    code?: string;
    useCustomCode?: boolean;
  };

  const normalizeSvgOrDataUrl = (o: any): string => {
    if (typeof o?.imageDataUrl === 'string' && o.imageDataUrl.trim()) {
      return o.imageDataUrl;
    }
    if (typeof o?.svgCode === 'string' && o.svgCode.trim()) {
      return `data:image/svg+xml;utf8,${encodeURIComponent(o.svgCode.trim())}`;
    }
    return '';
  };

  const rawObjects = Array.isArray(payload.generatedCustomObjects)
    ? payload.generatedCustomObjects
    : Array.isArray(payload.customObjects)
    ? payload.customObjects
    : [];

  const aiCodedObjects: AiCodedObjectEntry[] = rawObjects
    .filter((o: any) => o && typeof o.id === 'string' && typeof o.name === 'string')
    .map((o: any) => ({
      id: String(o.id),
      name: String(o.name),
      desc: String(o.desc || ''),
      imageDataUrl: normalizeSvgOrDataUrl(o),
      behavior: (['solid', 'hazard', 'spring', 'decor', 'coin'].includes(o.behavior)
        ? o.behavior
        : 'decor') as CustomAddonElement['behavior'],
      defaultW: Number(o.defaultW || o.width) || 40,
      defaultH: Number(o.defaultH || o.height) || 40,
      ...(Array.isArray(o.blocks) ? { blocks: o.blocks } : {}),
      ...(typeof o.code === 'string' && o.code.trim()
        ? { code: o.code, useCustomCode: Boolean(o.useCustomCode) }
        : {}),
    }))
    .filter((o: AiCodedObjectEntry) => Boolean(o.imageDataUrl));

  const rawColors = Array.isArray(payload.generatedCustomColors)
    ? payload.generatedCustomColors
    : Array.isArray(payload.customColors)
    ? payload.customColors
    : [];

  const aiCodedColors: CustomAddonColor[] = rawColors
    .filter((c: any) => c && typeof c.name === 'string' && typeof c.hex === 'string')
    .map((c: any) => ({
      id: String(c.id || `col_${Date.now()}`),
      name: String(c.name),
      hex: String(c.hex),
    }));

  const generatedCustomTheme: CustomTheme | undefined =
    payload.customTheme && typeof payload.customTheme === 'object' && payload.customTheme.name
      ? (payload.customTheme as CustomTheme)
      : customThemeFallback;

  const customElemLookup = new Map<
    string,
    {
      imageDataUrl: string;
      name: string;
      behavior: LevelElement['behavior'];
      blocks?: PluginWordBlock[];
      code?: string;
      useCustomCode?: boolean;
    }
  >();

  for (const aiObj of aiCodedObjects) {
    const meta = {
      imageDataUrl: aiObj.imageDataUrl,
      name: aiObj.name,
      behavior: aiObj.behavior,
      ...(aiObj.blocks ? { blocks: aiObj.blocks } : {}),
      ...(aiObj.code ? { code: aiObj.code, useCustomCode: aiObj.useCustomCode } : {}),
    };
    customElemLookup.set(aiObj.id, meta);
    customElemLookup.set(aiObj.id.toLowerCase(), meta);
    if (aiObj.name) customElemLookup.set(aiObj.name.trim().toLowerCase(), meta);
  }

  for (const addon of selectedAddons) {
    for (const el of addon.elements || []) {
      const meta = {
        imageDataUrl: el.imageDataUrl,
        name: el.name,
        behavior: el.behavior,
      };
      customElemLookup.set(el.id, meta);
      customElemLookup.set(el.id.toLowerCase(), meta);
      if (el.name) customElemLookup.set(el.name.trim().toLowerCase(), meta);
    }
    installAddon(addon);
    if (!isAddonEnabled(addon.id)) toggleAddonEnabled(addon.id);
  }

  const rawElements: LevelElement[] = Array.isArray(payload.elements) ? payload.elements : [];

  const hydratedElements: LevelElement[] = rawElements.map((el) => {
    const customMeta =
      customElemLookup.get(el.type) ||
      customElemLookup.get(String(el.type || '').toLowerCase()) ||
      (el.customName ? customElemLookup.get(el.customName.trim().toLowerCase()) : undefined);
    if (customMeta && customMeta.imageDataUrl) {
      return {
        ...el,
        customImg: customMeta.imageDataUrl,
        customName: customMeta.name,
        behavior: customMeta.behavior,
        ...(customMeta.blocks && customMeta.blocks.length > 0 && !el.pluginBlocks
          ? { pluginBlocks: customMeta.blocks }
          : {}),
        ...(customMeta.code && !el.pluginCode
          ? {
              pluginCode: customMeta.code,
              pluginUseCustomCode: Boolean(customMeta.useCustomCode),
            }
          : {}),
      };
    }
    return el;
  });

  const generatedMap: GameMap = {
    id: generateMapId(),
    title: String(payload.title || 'Cubio.ai Level').slice(0, 60),
    description: String(payload.description || 'Created by Cubio.ai').slice(0, 240),
    authorName: getCurrentUsername(),
    authorId: getMyCreatorId(),
    elements: hydratedElements,
    verified: false,
    playCount: 0,
    clearCount: 0,
    likesCount: 0,
    difficulty: (payload.difficulty || 'Normal') as DifficultyType,
    theme: (generatedCustomTheme?.name || payload.theme || 'Grassland') as ThemeType,
    ...(generatedCustomTheme ? { customTheme: generatedCustomTheme } : {}),
    gameMode: (['classic', 'coin_hunt', 'speed_trial', 'hardcore', 'low_gravity'].includes(
      payload.gameMode
    )
      ? payload.gameMode
      : 'classic') as MapGameMode,
    ...(typeof payload.timeLimitSec === 'number' && payload.timeLimitSec > 0
      ? { timeLimitSec: payload.timeLimitSec }
      : {}),
    createdAt: new Date().toISOString(),
    isAiGenerated: true,
    aiPrompt: trimmedPrompt.slice(0, 500),
  };

  saveLocalMap(generatedMap);

  return {
    map: generatedMap,
    customObjects: aiCodedObjects,
    customTheme: generatedCustomTheme,
    customColors: aiCodedColors,
  };
}

export async function generateMapWithGameAi(
  params: GameAiGenerateParams
): Promise<GameAiGenerateResult> {
  const {
    prompt,
    theme,
    difficulty,
    gameMode = 'Auto',
    timeLimitSec,
    selectedAddons,
    allowCustomProps = false,
    customTheme,
  } = params;

  const trimmedPrompt = prompt.trim();
  if (!trimmedPrompt) {
    throw new Error('Please describe what kind of map you want Cubio.ai to make.');
  }

  const addonPayload: SelectedAddonSpec[] = selectedAddons.map((addon) => ({
    id: addon.id,
    title: addon.title,
    elements: (addon.elements || []).map((el) => ({
      id: el.id,
      name: el.name,
      desc: el.desc || '',
      behavior: el.behavior,
      defaultW: el.defaultW || 32,
      defaultH: el.defaultH || 32,
    })),
  }));

  const remotePayload = await tryFetchAiBackend(
    '/api/cubio-ai/generate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: getSavedAiProvider(),
        prompt: trimmedPrompt,
        theme,
        difficulty,
        gameMode,
        ...(typeof timeLimitSec === 'number' ? { timeLimitSec } : {}),
        selectedAddons: addonPayload,
        allowCustomProps: Boolean(allowCustomProps),
        ...(customTheme ? { customTheme } : {}),
        storageContext: collectStorageTrainingContext(),
      }),
    },
    10_000
  );

  if (remotePayload && Array.isArray(remotePayload.elements)) {
    return hydrateAiPayloadToGenerateResult({
      payload: remotePayload,
      trimmedPrompt,
      selectedAddons,
      customThemeFallback: customTheme,
    });
  }

  // Seamless Static Host / GitHub Pages / cubioplay.com / Offline AI Fallback
  const corpus = await buildBrowserTrainedCorpus(false);
  const wantsCustomPropsInPrompt =
    Boolean(allowCustomProps) ||
    /\b(bad guy|bad guys|enemy|enemies|boss|bosses|minion|minions|monster|monsters|plugin|plugins|script|coded)\b/i.test(
      trimmedPrompt
    );
  const allowCustomTheme =
    !customTheme && (theme === 'Custom' || (Boolean(allowCustomProps) && theme === 'Auto'));

  const localGenerated = generateInHouseMap({
    prompt: trimmedPrompt,
    requestedTheme: String(theme || 'Auto'),
    requestedDifficulty: String(difficulty || 'Auto'),
    requestedGameMode: String(gameMode || 'Auto'),
    selectedAddons: addonPayload,
    model: corpus,
    allowCustomProps: wantsCustomPropsInPrompt,
    allowCustomTheme,
    requestedCustomThemeName: customTheme?.name,
  });

  if (typeof timeLimitSec === 'number' && timeLimitSec > 0) {
    (localGenerated as Record<string, any>).timeLimitSec = timeLimitSec;
  }

  return hydrateAiPayloadToGenerateResult({
    payload: localGenerated as Record<string, any>,
    trimmedPrompt,
    selectedAddons,
    customThemeFallback: customTheme,
  });
}

export interface GameAiModifyParams {
  map: GameMap;
  prompt: string;
  theme?: ThemeType | 'Auto' | 'Custom';
  difficulty?: DifficultyType | 'Auto';
  gameMode?: MapGameMode | 'Auto';
  selectedAddons?: PublishedAddon[];
  allowCustomProps?: boolean;
}

export async function modifyMapWithGameAi(
  params: GameAiModifyParams
): Promise<GameAiGenerateResult> {
  const {
    map,
    prompt,
    theme = 'Auto',
    difficulty = 'Auto',
    gameMode = 'Auto',
    selectedAddons = [],
    allowCustomProps = false,
  } = params;

  const trimmedPrompt = prompt.trim();
  if (!trimmedPrompt) {
    throw new Error('Please describe how you want Cubio.ai to change this level.');
  }

  const addonPayload: SelectedAddonSpec[] = selectedAddons.map((addon) => ({
    id: addon.id,
    title: addon.title,
    elements: (addon.elements || []).map((el) => ({
      id: el.id,
      name: el.name,
      desc: el.desc || '',
      behavior: el.behavior,
      defaultW: el.defaultW || 32,
      defaultH: el.defaultH || 32,
    })),
  }));

  const lightweightElements = (map.elements || []).map((el) => {
    const copy: Record<string, any> = { ...el };
    delete copy.customImg;
    delete copy.pluginBlocks;
    delete copy.pluginCode;
    delete copy.triggerOutputs;
    return copy;
  });

  const existingMapPayload = {
    title: map.title,
    description: map.description,
    theme: map.theme,
    difficulty: map.difficulty,
    gameMode: map.gameMode || 'classic',
    timeLimitSec: map.timeLimitSec,
    ...(map.customTheme ? { customTheme: map.customTheme } : {}),
    elements: lightweightElements,
  };

  let payload = await tryFetchAiBackend(
    '/api/cubio-ai/generate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: getSavedAiProvider(),
        prompt: trimmedPrompt,
        theme,
        difficulty,
        gameMode,
        selectedAddons: addonPayload,
        allowCustomProps: Boolean(allowCustomProps),
        existingMap: existingMapPayload,
        storageContext: collectStorageTrainingContext(),
      }),
    },
    10_000
  );

  if (!payload || !Array.isArray(payload.elements)) {
    const corpus = await buildBrowserTrainedCorpus(false);
    payload = generateInHouseMap({
      prompt: trimmedPrompt,
      requestedTheme: String(theme || 'Auto'),
      requestedDifficulty: String(difficulty || 'Auto'),
      requestedGameMode: String(gameMode || 'Auto'),
      selectedAddons: addonPayload,
      model: corpus,
      allowCustomProps: Boolean(allowCustomProps),
      allowCustomTheme: theme === 'Custom',
      existingMap: existingMapPayload,
    });
  }

  type AiCodedObjectEntry = CustomAddonElement & {
    blocks?: PluginWordBlock[];
    code?: string;
    useCustomCode?: boolean;
  };

  const normalizeSvgOrDataUrl = (o: any): string => {
    if (typeof o?.imageDataUrl === 'string' && o.imageDataUrl.trim()) return o.imageDataUrl;
    if (typeof o?.svgCode === 'string' && o.svgCode.trim()) {
      return `data:image/svg+xml;utf8,${encodeURIComponent(o.svgCode.trim())}`;
    }
    return '';
  };

  const rawObjects = Array.isArray(payload.generatedCustomObjects)
    ? payload.generatedCustomObjects
    : Array.isArray(payload.customObjects)
    ? payload.customObjects
    : [];

  const aiCodedObjects: AiCodedObjectEntry[] = rawObjects
    .filter((o: any) => o && typeof o.id === 'string' && typeof o.name === 'string')
    .map((o: any) => ({
      id: String(o.id),
      name: String(o.name),
      desc: String(o.desc || ''),
      imageDataUrl: normalizeSvgOrDataUrl(o),
      behavior: (['solid', 'hazard', 'spring', 'decor', 'coin'].includes(o.behavior)
        ? o.behavior
        : 'decor') as CustomAddonElement['behavior'],
      defaultW: Number(o.defaultW || o.width) || 40,
      defaultH: Number(o.defaultH || o.height) || 40,
      ...(Array.isArray(o.blocks) ? { blocks: o.blocks } : {}),
      ...(typeof o.code === 'string' && o.code.trim()
        ? { code: o.code, useCustomCode: Boolean(o.useCustomCode) }
        : {}),
    }))
    .filter((o: AiCodedObjectEntry) => Boolean(o.imageDataUrl));

  const rawColors = Array.isArray(payload.generatedCustomColors)
    ? payload.generatedCustomColors
    : Array.isArray(payload.customColors)
    ? payload.customColors
    : [];

  const aiCodedColors: CustomAddonColor[] = rawColors
    .filter((c: any) => c && typeof c.name === 'string' && typeof c.hex === 'string')
    .map((c: any) => ({
      id: String(c.id || `col_${Date.now()}`),
      name: String(c.name),
      hex: String(c.hex),
    }));

  const customElemLookup = new Map<
    string,
    {
      imageDataUrl: string;
      name: string;
      behavior: LevelElement['behavior'];
      blocks?: PluginWordBlock[];
      code?: string;
      useCustomCode?: boolean;
    }
  >();

  for (const aiObj of aiCodedObjects) {
    const meta = {
      imageDataUrl: aiObj.imageDataUrl,
      name: aiObj.name,
      behavior: aiObj.behavior,
      ...(aiObj.blocks ? { blocks: aiObj.blocks } : {}),
      ...(aiObj.code ? { code: aiObj.code, useCustomCode: aiObj.useCustomCode } : {}),
    };
    customElemLookup.set(aiObj.id, meta);
    customElemLookup.set(aiObj.id.toLowerCase(), meta);
    if (aiObj.name) customElemLookup.set(aiObj.name.trim().toLowerCase(), meta);
  }

  for (const addon of selectedAddons) {
    for (const el of addon.elements || []) {
      const meta = {
        imageDataUrl: el.imageDataUrl,
        name: el.name,
        behavior: el.behavior,
      };
      customElemLookup.set(el.id, meta);
      customElemLookup.set(el.id.toLowerCase(), meta);
      if (el.name) customElemLookup.set(el.name.trim().toLowerCase(), meta);
    }
  }

  const oldById = new Map<string, LevelElement>();
  const oldCustomByType = new Map<string, LevelElement>();
  for (const oldEl of map.elements || []) {
    if (oldEl.id) oldById.set(oldEl.id, oldEl);
    if (oldEl.customImg && oldEl.type && !oldCustomByType.has(oldEl.type)) {
      oldCustomByType.set(oldEl.type, oldEl);
    }
  }

  const rawElements: LevelElement[] = Array.isArray(payload.elements) ? payload.elements : [];

  const hydratedElements: LevelElement[] = rawElements.map((el) => {
    const prevEl = el.id ? oldById.get(el.id) : undefined;
    const customMeta =
      customElemLookup.get(el.type) ||
      customElemLookup.get(String(el.type || '').toLowerCase()) ||
      (el.customName ? customElemLookup.get(el.customName.trim().toLowerCase()) : undefined);

    const merged: LevelElement = {
      ...(prevEl ? prevEl : {}),
      ...el,
    };

    if (prevEl) {
      if (prevEl.customImg && !merged.customImg) merged.customImg = prevEl.customImg;
      if (prevEl.customName && !merged.customName) merged.customName = prevEl.customName;
      if (prevEl.pluginBlocks && !merged.pluginBlocks) merged.pluginBlocks = prevEl.pluginBlocks;
      if (prevEl.pluginCode && !merged.pluginCode) merged.pluginCode = prevEl.pluginCode;
      if (prevEl.triggerOutputs && !merged.triggerOutputs) {
        merged.triggerOutputs = prevEl.triggerOutputs;
      }
    }

    if (customMeta && customMeta.imageDataUrl) {
      merged.customImg = customMeta.imageDataUrl;
      merged.customName = customMeta.name;
      merged.behavior = customMeta.behavior;
      if (customMeta.blocks && customMeta.blocks.length > 0 && !merged.pluginBlocks) {
        merged.pluginBlocks = customMeta.blocks;
      }
      if (customMeta.code && !merged.pluginCode) {
        merged.pluginCode = customMeta.code;
        merged.pluginUseCustomCode = Boolean(customMeta.useCustomCode);
      }
    } else if (!merged.customImg) {
      const prevTyped = oldCustomByType.get(merged.type);
      if (prevTyped?.customImg) {
        merged.customImg = prevTyped.customImg;
        merged.customName = prevTyped.customName;
        merged.behavior = prevTyped.behavior;
      }
    }

    return merged;
  });

  const resolvedCustomTheme: CustomTheme | undefined =
    payload.customTheme && typeof payload.customTheme === 'object' && payload.customTheme.name
      ? (payload.customTheme as CustomTheme)
      : theme === 'Auto' && (!payload.theme || payload.theme === map.theme)
      ? map.customTheme
      : undefined;

  const nextTheme = (resolvedCustomTheme?.name ||
    payload.theme ||
    map.theme ||
    'Grassland') as ThemeType;
  const nextGameMode = (['classic', 'coin_hunt', 'speed_trial', 'hardcore', 'low_gravity'].includes(
    payload.gameMode
  )
    ? payload.gameMode
    : map.gameMode || 'classic') as MapGameMode;

  const updatedMap: GameMap = {
    ...map,
    title: String(payload.title || map.title || 'Cubio.ai Level').slice(0, 60),
    description: String(payload.description || map.description || 'Updated by Cubio.ai').slice(
      0,
      240
    ),
    elements: hydratedElements,
    verified: false,
    difficulty: (payload.difficulty || map.difficulty || 'Normal') as DifficultyType,
    theme: nextTheme,
    ...(resolvedCustomTheme ? { customTheme: resolvedCustomTheme } : { customTheme: undefined }),
    gameMode: nextGameMode,
    ...(typeof payload.timeLimitSec === 'number' && payload.timeLimitSec > 0
      ? { timeLimitSec: payload.timeLimitSec }
      : nextGameMode === 'speed_trial'
      ? { timeLimitSec: map.timeLimitSec || 45 }
      : { timeLimitSec: undefined }),
    isAiGenerated: true,
    aiPrompt: trimmedPrompt.slice(0, 500),
  };

  saveLocalMap(updatedMap);

  return {
    map: updatedMap,
    customObjects: aiCodedObjects,
    customTheme: resolvedCustomTheme,
    customColors: aiCodedColors,
  };
}

export function extractPackagableContentFromMap(map: GameMap): {
  elements: CustomAddonElement[];
  themes: CustomTheme[];
  hasContent: boolean;
} {
  const seen = new Map<string, CustomAddonElement>();

  for (const el of map.elements || []) {
    if (!el.customImg) continue;
    const key = `${(el.customName || el.type).trim().toLowerCase()}::${el.behavior || 'decor'}::${el.customImg.slice(0, 96)}`;
    if (!seen.has(key)) {
      seen.set(key, {
        id:
          el.type &&
          ![
            'ground',
            'grass',
            'ice',
            'slime',
            'glassblock',
            'beatblock',
            'water',
            'platform',
            'movingplatform',
            'fallingplatform',
            'crumble',
            'conveyor',
            'cloudpad',
            'gravitypipe',
            'trapdoor',
            'metal',
            'brick',
            'wood',
            'stone',
            'girder',
            'scaffold',
            'pillar',
            'particleemitter',
            'spike',
            'lava',
            'sawblade',
            'spring',
            'bouncewall',
            'boostpad',
            'dashring',
            'laserbeam',
            'shieldorb',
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
            'key',
            'lockeddoor',
            'chest',
            'coin',
            'starcoin',
            'checkpoint',
            'flag',
            'coinvault',
            'spawn',
            'crate',
            'fogzone',
            'blackhole',
            'text',
            'arrow',
            'chaser',
            'hopper',
            'flyer',
            'turret',
            'shieldguard',
            'spider',
            'boss',
            'spikeball',
            'dragonegg',
            'tree',
            'pinetree',
            'bush',
            'flower',
            'rock',
            'lantern',
            'fence',
            'signpost',
            'door',
            'cubio_npc',
            'npc_car',
            'car_truck',
            'car_sportscar',
            'car_bus',
            'car_train',
          ].includes(el.type)
            ? el.type
            : `prop_${Date.now()}_${seen.size}`,
        name: (el.customName || el.type || `Custom Prop ${seen.size + 1}`).slice(0, 32),
        desc: `${el.behavior || 'decor'} custom object from "${map.title || 'Map'}"`,
        imageDataUrl: el.customImg,
        behavior: (el.behavior || 'decor') as CustomAddonElement['behavior'],
        defaultW: el.width || 40,
        defaultH: el.height || 40,
      });
    }
  }

  const elements = Array.from(seen.values());
  const themes = map.customTheme ? [map.customTheme] : [];

  return {
    elements,
    themes,
    hasContent: elements.length > 0 || themes.length > 0,
  };
}

export async function packageAiPropsIntoAddon(params: {
  title: string;
  description: string;
  customObjects: CustomAddonElement[];
  customTheme?: CustomTheme;
  customColors?: CustomAddonColor[];
  isAiGenerated?: boolean;
}): Promise<PublishedAddon> {
  const themes = params.customTheme ? [params.customTheme] : [];
  const colors = Array.isArray(params.customColors) ? params.customColors : [];
  const objects = Array.isArray(params.customObjects) ? params.customObjects : [];

  const cleanTitle = params.title.trim() || 'Cubio.ai Custom Pack';
  const cleanDesc =
    params.description.trim() ||
    `Custom content coded by Cubio.ai (${objects.length} objects${themes.length > 0 ? `, ${themes[0].name} theme` : ''}).`;

  if (objects.length === 0 && themes.length === 0 && colors.length === 0) {
    throw new Error('No custom props, themes, or colors available to package.');
  }

  const published = await publishCommunityAddon({
    title: cleanTitle.slice(0, 60),
    description: cleanDesc.slice(0, 240),
    authorName: getCurrentUsername() || 'Cubio.ai',
    authorId: getMyCreatorId(),
    elements: objects,
    hats: [],
    colors,
    themes,
    isAiGenerated: params.isAiGenerated ?? true,
  });

  incrementProfileStat('addonsCreated');
  return published;
}

export interface GameAiGeneratedPluginResult {
  pluginTitle: string;
  pluginDescription: string;
  itemName: string;
  itemDescription: string;
  baseBehavior: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';
  shapes: PluginCanvasShape[];
  blocks: PluginWordBlock[];
  code?: string;
  useCustomCode?: boolean;
}

export async function generatePluginWithGameAi(
  prompt: string
): Promise<GameAiGeneratedPluginResult> {
  const trimmed = prompt.trim();
  if (!trimmed) {
    throw new Error('Describe what you want Cubio.ai to design and code.');
  }

  const remote = await tryFetchAiBackend(
    '/api/cubio-ai/plugin',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: getSavedAiProvider(),
        prompt: trimmed,
        storageContext: collectStorageTrainingContext(),
      }),
    },
    6500
  );

  if (remote && remote.itemName && Array.isArray(remote.shapes)) {
    return remote as unknown as GameAiGeneratedPluginResult;
  }

  // Static Host / GitHub Pages / cubioplay.com In-Browser Plugin Synthesis
  const corpus = await buildBrowserTrainedCorpus(false);
  return generateInHousePlugin(trimmed, corpus) as GameAiGeneratedPluginResult;
}

export const generatePluginWithCubioAi = generatePluginWithGameAi;

// =========================================================================
// Cubio.ai Project Stitch Backend Client (with GitHub Pages / cubioplay.com fallback)
// =========================================================================
export async function planStitchWithGameAi(params: {
  maps: GameMap[];
  lastMapId?: string;
  seed?: string;
}): Promise<StitchSequencePlanResult> {
  const shuffledMaps = [...(params.maps || [])];
  for (let i = shuffledMaps.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = shuffledMaps[i];
    shuffledMaps[i] = shuffledMaps[j];
    shuffledMaps[j] = tmp;
  }

  const stitchSeed =
    params.seed || `stitch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  const candidates: StitchMapCandidateMeta[] = shuffledMaps.slice(0, 80).map((m) => ({
    id: m.id,
    title: m.title,
    theme: m.theme,
    difficulty: m.difficulty,
    playCount: m.playCount,
    clearCount: m.clearCount,
    likesCount: m.likesCount,
    elementTypes: Array.from(
      new Set((m.elements || []).map((e) => e?.type).filter(Boolean))
    ).slice(0, 20),
    hasGravityFlip: Boolean(m.elements?.some((e) => e && e.type === 'gravityflip')),
  }));

  const remote = await tryFetchAiBackend(
    '/api/cubio-ai/stitch',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        candidates,
        lastMapId: params.lastMapId,
        seed: stitchSeed,
        storageContext: collectStorageTrainingContext(),
      }),
    },
    1800
  );

  if (remote && Array.isArray(remote.orderedMapIds) && remote.orderedMapIds.length > 0) {
    return remote as unknown as StitchSequencePlanResult;
  }

  const corpus = await buildBrowserTrainedCorpus(false);
  return planProjectStitchWithCubioAi({
    candidates,
    model: corpus,
    lastMapId: params.lastMapId,
    seed: stitchSeed,
  });
}

// =========================================================================
// CubioAI (cubio-v3) Autonomous NPC Chat & Voice Assistant Client
// =========================================================================
export async function askCubioNpcAi(params: {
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
  mapSummary?: import('./cubioAiEngine').NpcMapSummary;
}): Promise<{ reply: string; npcName: string; modelName: string }> {
  const remote = await tryFetchAiBackend(
    '/api/cubio-ai/npc-chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...params,
        storageContext: collectStorageTrainingContext(),
      }),
    },
    4500
  );

  if (remote && typeof remote.reply === 'string' && remote.reply.trim()) {
    return {
      reply: stripEmojisLocal(remote.reply),
      npcName: String(remote.npcName || params.npcName || 'Cubio Guide'),
      modelName: String(remote.modelName || 'cubio-v3'),
    };
  }

  const corpus = await buildBrowserTrainedCorpus(false).catch(() => null);
  return generateNpcChatReply({
    ...params,
    model: corpus,
  });
}

