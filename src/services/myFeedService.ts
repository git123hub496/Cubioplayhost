import { useEffect, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { GameMap, GameWorld } from '../types';
import {
  getMapAuthorList,
  getMyCreatorId,
  isLocalAccountMode,
  isOnlineNow,
} from './mapStorage';

export type FeedCategory =
  | 'my_feed'
  | 'trending'
  | 'cubio_ai'
  | 'hidden_gems'
  | 'similar'
  | 'top_creators'
  | 'newly_published';

export type MapStyleKind = 'puzzle' | 'speedrun' | 'precision' | 'story';
export type MapLengthBucket = 'short' | 'medium' | 'long';

export interface FeedCategoryMeta {
  id: FeedCategory;
  label: string;
  subtitle: string;
}

export const FEED_CATEGORIES: FeedCategoryMeta[] = [
  {
    id: 'my_feed',
    label: 'My Feed',
    subtitle: 'Personalized picks built from what you play, like, and skip',
  },
  {
    id: 'trending',
    label: 'Trending',
    subtitle: 'Hot courses climbing in plays and clears',
  },
  {
    id: 'cubio_ai',
    label: 'Cubio AI Picks',
    subtitle: 'Featured AI-crafted and daily cloud courses',
  },
  {
    id: 'hidden_gems',
    label: 'Hidden Gems',
    subtitle: 'Underrated high-quality courses waiting to be discovered',
  },
  {
    id: 'similar',
    label: 'Similar To Maps You Enjoy',
    subtitle: 'Courses matching maps you liked, favorited, or cleared',
  },
  {
    id: 'top_creators',
    label: 'Top Creators',
    subtitle: 'Builders with top-rated levels and creators you follow',
  },
  {
    id: 'newly_published',
    label: 'Newly Published',
    subtitle: 'Fresh releases published across Cubio',
  },
];

export interface PositiveMapSnapshot {
  mapId: string;
  title: string;
  difficulty: string;
  theme: string;
  lengthBucket: MapLengthBucket;
  styles: MapStyleKind[];
  creatorKey: string;
  isAi: boolean;
  ts: number;
}

export interface FeedPreferencesState {
  difficultyScores: Record<string, number>;
  lengthScores: Record<MapLengthBucket, number>;
  themeScores: Record<string, number>;
  creatorScores: Record<string, number>;
  worldScores: Record<string, number>;
  originScores: { ai: number; human: number };
  styleScores: Record<MapStyleKind, number>;
  favoritedMapIds: string[];
  likedMapIds: string[];
  followedCreators: Record<string, string>;
  positiveMapProfiles: PositiveMapSnapshot[];
  dislikedMapIds: Record<string, number>;
  playedMapIds: Record<string, number>;
  mapAffinityAdjust: Record<string, number>;
  totalSignals: number;
  updatedAt: string;
}

export interface ExtractedMapFeatures {
  difficulty: string;
  lengthBucket: MapLengthBucket;
  theme: string;
  isAi: boolean;
  styles: MapStyleKind[];
  creatorKeys: string[];
  primaryCreatorKey: string;
  creatorDisplay: string;
  clearRate: number;
  popularity: number;
  recencyHours: number;
}

export interface FeedRankedItem {
  map: GameMap;
  score: number;
  reason: string;
  primaryTag: string;
  features: ExtractedMapFeatures;
}

const FEED_STORAGE_PREFIX = 'cag_my_feed_state_v1_';
export const FEED_UPDATED_EVENT = 'cag_my_feed_updated';
const MY_FEED_HIDDEN_KEY = 'cag_hide_my_feed_v1';
export const MY_FEED_VISIBILITY_EVENT = 'cag_my_feed_visibility_changed';

export function isMyFeedHidden(): boolean {
  try {
    return localStorage.getItem(MY_FEED_HIDDEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMyFeedHidden(hidden: boolean): void {
  try {
    if (hidden) {
      localStorage.setItem(MY_FEED_HIDDEN_KEY, '1');
    } else {
      localStorage.removeItem(MY_FEED_HIDDEN_KEY);
    }
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(MY_FEED_VISIBILITY_EVENT, { detail: hidden }));
  }
}

export function useMyFeedHidden(): boolean {
  const [hidden, setHidden] = useState<boolean>(() => isMyFeedHidden());
  useEffect(() => {
    const sync = () => setHidden(isMyFeedHidden());
    window.addEventListener(MY_FEED_VISIBILITY_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(MY_FEED_VISIBILITY_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return hidden;
}

function createDefaultFeedState(): FeedPreferencesState {
  return {
    difficultyScores: {},
    lengthScores: { short: 0, medium: 0, long: 0 },
    themeScores: {},
    creatorScores: {},
    worldScores: {},
    originScores: { ai: 0, human: 0 },
    styleScores: { puzzle: 0, speedrun: 0, precision: 0, story: 0 },
    favoritedMapIds: [],
    likedMapIds: [],
    followedCreators: {},
    positiveMapProfiles: [],
    dislikedMapIds: {},
    playedMapIds: {},
    mapAffinityAdjust: {},
    totalSignals: 0,
    updatedAt: '',
  };
}

function getStorageKey(profileId?: string): string {
  const id = (profileId || getMyCreatorId() || 'local').trim() || 'local';
  return `${FEED_STORAGE_PREFIX}${id}`;
}

function clampWeight(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-35, Math.min(60, Math.round(value * 100) / 100));
}

function normalizeCreatorKey(creatorId?: string, creatorName?: string): string {
  const id = (creatorId || '').trim();
  const isGenericId =
    !id ||
    id === 'unknown' ||
    id === 'imported' ||
    id === 'system' ||
    id === 'builtin' ||
    id === 'player';
  if (!isGenericId) return `id:${id.toLowerCase()}`;
  const cleanName = (creatorName || '').trim().toLowerCase();
  if (cleanName && cleanName !== 'anonymous' && cleanName !== 'creator') {
    return `name:${cleanName}`;
  }
  return '';
}

function sanitizePlayedMapIds(
  rawPlayed: unknown,
  fallbackDisliked?: Record<string, number>
): Record<string, number> {
  const entries: Array<[string, number]> = [];
  if (rawPlayed && typeof rawPlayed === 'object' && !Array.isArray(rawPlayed)) {
    for (const [k, v] of Object.entries(rawPlayed as Record<string, unknown>)) {
      const id = String(k || '').trim();
      const ts = Number(v);
      if (id && Number.isFinite(ts) && ts > 0) {
        entries.push([id, ts]);
      }
    }
  } else if (fallbackDisliked && typeof fallbackDisliked === 'object') {
    for (const [k, v] of Object.entries(fallbackDisliked)) {
      const id = String(k || '').trim();
      const ts = Number(v) || Date.now();
      if (id) entries.push([id, ts]);
    }
  }
  entries.sort((a, b) => b[1] - a[1]);
  const out: Record<string, number> = {};
  for (const [id, ts] of entries.slice(0, 400)) {
    out[id] = ts;
  }
  return out;
}

function sanitizeFeedState(raw: any): FeedPreferencesState {
  const base = createDefaultFeedState();
  if (!raw || typeof raw !== 'object') return base;
  const dislikedMapIds =
    raw.dislikedMapIds && typeof raw.dislikedMapIds === 'object'
      ? raw.dislikedMapIds
      : {};
  return {
    difficultyScores:
      raw.difficultyScores && typeof raw.difficultyScores === 'object'
        ? raw.difficultyScores
        : {},
    lengthScores: {
      short: Number(raw.lengthScores?.short || 0),
      medium: Number(raw.lengthScores?.medium || 0),
      long: Number(raw.lengthScores?.long || 0),
    },
    themeScores:
      raw.themeScores && typeof raw.themeScores === 'object' ? raw.themeScores : {},
    creatorScores:
      raw.creatorScores && typeof raw.creatorScores === 'object' ? raw.creatorScores : {},
    worldScores:
      raw.worldScores && typeof raw.worldScores === 'object' ? raw.worldScores : {},
    originScores: {
      ai: Number(raw.originScores?.ai || 0),
      human: Number(raw.originScores?.human || 0),
    },
    styleScores: {
      puzzle: Number(raw.styleScores?.puzzle || 0),
      speedrun: Number(raw.styleScores?.speedrun || 0),
      precision: Number(raw.styleScores?.precision || 0),
      story: Number(raw.styleScores?.story || 0),
    },
    favoritedMapIds: Array.isArray(raw.favoritedMapIds)
      ? Array.from(new Set<string>(raw.favoritedMapIds.map((x: unknown) => String(x)))).slice(0, 120)
      : [],
    likedMapIds: Array.isArray(raw.likedMapIds)
      ? Array.from(new Set<string>(raw.likedMapIds.map((x: unknown) => String(x)))).slice(0, 120)
      : [],
    followedCreators:
      raw.followedCreators && typeof raw.followedCreators === 'object'
        ? raw.followedCreators
        : {},
    positiveMapProfiles: Array.isArray(raw.positiveMapProfiles)
      ? raw.positiveMapProfiles.slice(0, 25)
      : [],
    dislikedMapIds,
    playedMapIds: sanitizePlayedMapIds(raw.playedMapIds, dislikedMapIds),
    mapAffinityAdjust:
      raw.mapAffinityAdjust && typeof raw.mapAffinityAdjust === 'object'
        ? raw.mapAffinityAdjust
        : {},
    totalSignals: Math.max(0, Number(raw.totalSignals || 0)),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export function getFeedPreferencesState(profileId?: string): FeedPreferencesState {
  try {
    const raw = localStorage.getItem(getStorageKey(profileId));
    if (!raw) return createDefaultFeedState();
    return sanitizeFeedState(JSON.parse(raw));
  } catch {
    return createDefaultFeedState();
  }
}

let cloudSyncTimer: number | null = null;

function scheduleFeedCloudSync(profileId: string, state: FeedPreferencesState) {
  if (
    !profileId ||
    profileId.startsWith('loc_') ||
    isLocalAccountMode() ||
    !isOnlineNow()
  ) {
    return;
  }
  if (cloudSyncTimer !== null) {
    window.clearTimeout(cloudSyncTimer);
  }
  cloudSyncTimer = window.setTimeout(() => {
    cloudSyncTimer = null;
    if (!isOnlineNow() || isLocalAccountMode()) return;
    try {
      const payloadJson = JSON.stringify(state);
      if (payloadJson.length > 62000) return;
      setDoc(
        doc(db, 'profiles', profileId),
        {
          feedPrefsJson: payloadJson,
          feedUpdatedAt: state.updatedAt || new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    } catch {}
  }, 900);
}

function saveFeedPreferencesState(state: FeedPreferencesState, profileId?: string) {
  const pid = (profileId || getMyCreatorId() || 'local').trim() || 'local';
  const next: FeedPreferencesState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(getStorageKey(pid), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(FEED_UPDATED_EVENT));
  } catch {}
  scheduleFeedCloudSync(pid, next);
}

export function hydrateFeedFromCloudProfile(
  profileId: string,
  data: Record<string, any>
): void {
  if (!profileId || typeof data?.feedPrefsJson !== 'string' || !data.feedPrefsJson.trim()) {
    return;
  }
  try {
    const cloudState = sanitizeFeedState(JSON.parse(data.feedPrefsJson));
    const localState = getFeedPreferencesState(profileId);
    const cloudTs = Date.parse(String(data.feedUpdatedAt || cloudState.updatedAt || '')) || 0;
    const localTs = Date.parse(localState.updatedAt || '') || 0;
    const hasLocalActivity =
      localState.totalSignals > 0 || Object.keys(localState.playedMapIds).length > 0;
    if (!hasLocalActivity || cloudTs > localTs + 1000) {
      const mergedPlayed = sanitizePlayedMapIds({
        ...cloudState.playedMapIds,
        ...localState.playedMapIds,
      });
      const mergedState: FeedPreferencesState = {
        ...cloudState,
        playedMapIds: mergedPlayed,
      };
      localStorage.setItem(getStorageKey(profileId), JSON.stringify(mergedState));
      window.dispatchEvent(new CustomEvent(FEED_UPDATED_EVENT));
    }
  } catch {}
}

export function isColdStartFeed(state?: FeedPreferencesState): boolean {
  const current = state || getFeedPreferencesState();
  return current.totalSignals < 3;
}

export function extractMapFeatures(map: GameMap): ExtractedMapFeatures {
  const elements = Array.isArray(map.elements) ? map.elements : [];
  let maxX = 1200;
  let hasPuzzleBlock = false;
  let hasSpeedBlock = false;
  let hasPrecisionBlock = false;
  let hasStoryBlock = false;

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    const rightEdge = (Number(el.x) || 0) + (Number(el.width) || 0);
    if (rightEdge > maxX) maxX = rightEdge;
    switch (el.type) {
      case 'key':
      case 'lockeddoor':
      case 'switchblock':
      case 'trigger':
      case 'bridgeblock':
      case 'crate':
      case 'coinvault':
      case 'pushblock':
      case 'portal':
      case 'warp_portal':
        hasPuzzleBlock = true;
        break;
      case 'boostpad':
      case 'dashring':
      case 'ice':
      case 'speedpad':
        hasSpeedBlock = true;
        break;
      case 'spike':
      case 'sawblade':
      case 'laserbeam':
      case 'fallingplatform':
      case 'crumble':
      case 'movingplatform':
      case 'lava':
        hasPrecisionBlock = true;
        break;
      case 'signpost':
      case 'text':
      case 'boss':
      case 'dragonegg':
      case 'npc':
        hasStoryBlock = true;
        break;
      default:
        break;
    }
  }

  const lengthBucket: MapLengthBucket =
    maxX > 4800 ? 'long' : maxX >= 2500 ? 'medium' : 'short';

  const titleAndDesc = `${map.title || ''} ${map.description || ''}`.toLowerCase();
  const styles: MapStyleKind[] = [];
  if (
    hasPuzzleBlock ||
    map.gameMode === 'coin_hunt' ||
    /puzzle|key|vault|maze|switch|brain|riddle/.test(titleAndDesc)
  ) {
    styles.push('puzzle');
  }
  if (
    hasSpeedBlock ||
    map.gameMode === 'speed_trial' ||
    /speed|rush|dash|turbo|race|fast/.test(titleAndDesc)
  ) {
    styles.push('speedrun');
  }
  if (
    hasPrecisionBlock ||
    map.gameMode === 'hardcore' ||
    map.difficulty === 'Hard' ||
    map.difficulty === 'Insane' ||
    /kaizo|spike|precision|hard|tower|climb|jump/.test(titleAndDesc)
  ) {
    styles.push('precision');
  }
  if (
    hasStoryBlock ||
    (Array.isArray(map.themeZones) && map.themeZones.length > 0) ||
    lengthBucket === 'long' ||
    /story|quest|chapter|adventure|world|journey|castle|temple/.test(titleAndDesc)
  ) {
    styles.push('story');
  }
  if (styles.length === 0) {
    styles.push('precision');
  }

  const creatorKeys: string[] = [];
  const primaryKey = normalizeCreatorKey(map.authorId, map.authorName);
  if (primaryKey) creatorKeys.push(primaryKey);
  const nameKey = normalizeCreatorKey(undefined, map.authorName);
  if (nameKey && !creatorKeys.includes(nameKey)) creatorKeys.push(nameKey);
  for (const author of getMapAuthorList(map)) {
    const k = normalizeCreatorKey(author.id, author.name);
    if (k && !creatorKeys.includes(k)) creatorKeys.push(k);
    const nk = normalizeCreatorKey(undefined, author.name);
    if (nk && !creatorKeys.includes(nk)) creatorKeys.push(nk);
  }

  const plays = Math.max(0, Number(map.playCount || 0));
  const clears = Math.max(0, Number(map.clearCount || 0));
  const likes = Math.max(0, Number(map.likesCount || 0));
  const clearRate = plays > 0 ? Math.min(1, clears / plays) : 0.45;
  const popularity = plays + clears * 2 + likes * 3.5;

  const createdMs = Date.parse(map.createdAt || '') || 0;
  const recencyHours =
    createdMs > 0 ? Math.max(0, (Date.now() - createdMs) / 3600000) : 720;

  return {
    difficulty: map.difficulty || 'Normal',
    lengthBucket,
    theme: map.theme || 'Grassland',
    isAi: Boolean(map.isAiGenerated || map.isDailyLevel),
    styles,
    creatorKeys,
    primaryCreatorKey: primaryKey || nameKey || '',
    creatorDisplay: map.authorName || 'Creator',
    clearRate,
    popularity,
    recencyHours,
  };
}

function applySignalDelta(
  state: FeedPreferencesState,
  map: GameMap,
  weightDelta: number,
  options?: {
    recordPositiveSnapshot?: boolean;
    markSkipCooldown?: boolean;
    markPlayed?: boolean;
    signalDeltaCount?: number;
  }
): FeedPreferencesState {
  const f = extractMapFeatures(map);
  const next: FeedPreferencesState = {
    ...state,
    difficultyScores: { ...state.difficultyScores },
    lengthScores: { ...state.lengthScores },
    themeScores: { ...state.themeScores },
    creatorScores: { ...state.creatorScores },
    worldScores: { ...state.worldScores },
    originScores: { ...state.originScores },
    styleScores: { ...state.styleScores },
    favoritedMapIds: [...state.favoritedMapIds],
    likedMapIds: [...state.likedMapIds],
    followedCreators: { ...state.followedCreators },
    positiveMapProfiles: [...state.positiveMapProfiles],
    dislikedMapIds: { ...state.dislikedMapIds },
    mapAffinityAdjust: { ...state.mapAffinityAdjust },
  };

  next.difficultyScores[f.difficulty] = clampWeight(
    (next.difficultyScores[f.difficulty] || 0) + weightDelta
  );
  next.lengthScores[f.lengthBucket] = clampWeight(
    (next.lengthScores[f.lengthBucket] || 0) + weightDelta
  );
  next.themeScores[f.theme] = clampWeight((next.themeScores[f.theme] || 0) + weightDelta);

  if (f.isAi) {
    next.originScores.ai = clampWeight(next.originScores.ai + weightDelta);
  } else {
    next.originScores.human = clampWeight(next.originScores.human + weightDelta);
  }

  for (const s of f.styles) {
    next.styleScores[s] = clampWeight((next.styleScores[s] || 0) + weightDelta);
  }

  for (const ck of f.creatorKeys) {
    next.creatorScores[ck] = clampWeight((next.creatorScores[ck] || 0) + weightDelta * 0.9);
  }

  next.mapAffinityAdjust[map.id] = clampWeight(
    (next.mapAffinityAdjust[map.id] || 0) + weightDelta * 1.4
  );

  if (options?.recordPositiveSnapshot && weightDelta > 0) {
    const filtered = next.positiveMapProfiles.filter((p) => p.mapId !== map.id);
    filtered.unshift({
      mapId: map.id,
      title: map.title || 'Map',
      difficulty: f.difficulty,
      theme: f.theme,
      lengthBucket: f.lengthBucket,
      styles: f.styles,
      creatorKey: f.primaryCreatorKey,
      isAi: f.isAi,
      ts: Date.now(),
    });
    next.positiveMapProfiles = filtered.slice(0, 25);
    if (next.dislikedMapIds[map.id]) {
      delete next.dislikedMapIds[map.id];
    }
  }

  if (options?.markSkipCooldown) {
    next.dislikedMapIds[map.id] = Date.now();
  }

  if (options?.markPlayed) {
    next.playedMapIds = sanitizePlayedMapIds({
      ...next.playedMapIds,
      [map.id]: Date.now(),
    });
  }

  next.totalSignals = Math.max(0, next.totalSignals + (options?.signalDeltaCount ?? 1));
  return next;
}

// ---------- Positive & Play History Recorders ----------

export function recordFeedMapPlayed(map: GameMap): void {
  if (!map?.id) return;
  const state = getFeedPreferencesState();
  const next: FeedPreferencesState = {
    ...state,
    playedMapIds: sanitizePlayedMapIds({
      ...state.playedMapIds,
      [map.id]: Date.now(),
    }),
  };
  saveFeedPreferencesState(next);
}

export function recordFeedMapCompleted(map: GameMap, clearTimeMs: number): void {
  const state = getFeedPreferencesState();
  const timeBonus = clearTimeMs >= 25000 ? 1.2 : 0;
  const next = applySignalDelta(state, map, 4.2 + timeBonus, {
    recordPositiveSnapshot: true,
    markPlayed: true,
    signalDeltaCount: 1,
  });
  saveFeedPreferencesState(next);
}

export function recordFeedMapReplayed(map: GameMap): void {
  const state = getFeedPreferencesState();
  const next = applySignalDelta(state, map, 2.4, {
    recordPositiveSnapshot: true,
    markPlayed: true,
    signalDeltaCount: 1,
  });
  saveFeedPreferencesState(next);
}

export function recordFeedMapLiked(map: GameMap): void {
  const state = getFeedPreferencesState();
  if (state.likedMapIds.includes(map.id)) return;
  const next = applySignalDelta(state, map, 3.6, {
    recordPositiveSnapshot: true,
    signalDeltaCount: 1,
  });
  next.likedMapIds = [map.id, ...next.likedMapIds.filter((id) => id !== map.id)].slice(0, 120);
  saveFeedPreferencesState(next);
}

export function isFeedFavoriteMap(mapId: string): boolean {
  return getFeedPreferencesState().favoritedMapIds.includes(mapId);
}

export function toggleFeedFavoriteMap(map: GameMap): boolean {
  const state = getFeedPreferencesState();
  const alreadyFav = state.favoritedMapIds.includes(map.id);
  if (alreadyFav) {
    const next = applySignalDelta(state, map, -2.5, {
      recordPositiveSnapshot: false,
      signalDeltaCount: 0,
    });
    next.favoritedMapIds = next.favoritedMapIds.filter((id) => id !== map.id);
    saveFeedPreferencesState(next);
    return false;
  }
  const next = applySignalDelta(state, map, 4.8, {
    recordPositiveSnapshot: true,
    signalDeltaCount: 1,
  });
  next.favoritedMapIds = [map.id, ...next.favoritedMapIds.filter((id) => id !== map.id)].slice(
    0,
    120
  );
  saveFeedPreferencesState(next);
  return true;
}

export function recordFeedTimePlayed(map: GameMap, elapsedMs: number): void {
  if (elapsedMs < 20000) return;
  const state = getFeedPreferencesState();
  const weight = Math.min(3.4, 1.2 + (elapsedMs / 60000) * 1.8);
  const next = applySignalDelta(state, map, weight, {
    recordPositiveSnapshot: elapsedMs >= 35000,
    markPlayed: true,
    signalDeltaCount: 1,
  });
  saveFeedPreferencesState(next);
}

export function recordFeedWorldCompleted(world: GameWorld, clearedMaps?: GameMap[]): void {
  let state = getFeedPreferencesState();
  const nextWorldScores = { ...state.worldScores };
  nextWorldScores[world.id] = clampWeight((nextWorldScores[world.id] || 0) + 5.0);
  const worldCreatorKey = normalizeCreatorKey(world.authorId, world.authorName);
  const nextCreatorScores = { ...state.creatorScores };
  if (worldCreatorKey) {
    nextCreatorScores[worldCreatorKey] = clampWeight((nextCreatorScores[worldCreatorKey] || 0) + 4.0);
  }
  state = {
    ...state,
    worldScores: nextWorldScores,
    creatorScores: nextCreatorScores,
    totalSignals: state.totalSignals + 1,
  };
  if (Array.isArray(clearedMaps) && clearedMaps.length > 0) {
    for (const stageMap of clearedMaps.slice(0, 6)) {
      state = applySignalDelta(state, stageMap, 1.5, {
        recordPositiveSnapshot: true,
        signalDeltaCount: 0,
      });
    }
  }
  saveFeedPreferencesState(state);
}

export function isFollowingCreator(creatorId?: string, creatorName?: string): boolean {
  const key = normalizeCreatorKey(creatorId, creatorName);
  if (!key) return false;
  const state = getFeedPreferencesState();
  return Boolean(state.followedCreators[key]);
}

export function toggleFollowCreator(creatorId?: string, creatorName?: string): boolean {
  const key = normalizeCreatorKey(creatorId, creatorName);
  if (!key) return false;
  const state = getFeedPreferencesState();
  const nextFollowed = { ...state.followedCreators };
  const nextCreators = { ...state.creatorScores };
  const nameKey = normalizeCreatorKey(undefined, creatorName);

  if (nextFollowed[key]) {
    delete nextFollowed[key];
    nextCreators[key] = clampWeight((nextCreators[key] || 0) - 5.0);
    if (nameKey && nameKey !== key) {
      nextCreators[nameKey] = clampWeight((nextCreators[nameKey] || 0) - 5.0);
    }
    saveFeedPreferencesState({
      ...state,
      followedCreators: nextFollowed,
      creatorScores: nextCreators,
    });
    return false;
  }

  nextFollowed[key] = (creatorName || 'Creator').trim() || 'Creator';
  nextCreators[key] = clampWeight((nextCreators[key] || 0) + 6.0);
  if (nameKey && nameKey !== key) {
    nextCreators[nameKey] = clampWeight((nextCreators[nameKey] || 0) + 6.0);
  }
  saveFeedPreferencesState({
    ...state,
    followedCreators: nextFollowed,
    creatorScores: nextCreators,
    totalSignals: state.totalSignals + 1,
  });
  return true;
}

// ---------- Negative Signal Recorders ----------

export function recordFeedKSkip(
  map: GameMap,
  elapsedMs: number,
  reachedCheckpoint1: boolean,
  hasCheckpoints: boolean
): void {
  const state = getFeedPreferencesState();
  let penalty = -2.6; // Any K skip teaches the feed what the player dislikes
  if (elapsedMs < 10000) {
    penalty -= 2.2; // Rapid K skip
  }
  if (!reachedCheckpoint1 && hasCheckpoints) {
    penalty -= 1.6; // Left before checkpoint 1
  }
  if (elapsedMs < 12000) {
    penalty -= 1.0; // Very low play time
  }
  const next = applySignalDelta(state, map, penalty, {
    markSkipCooldown: true,
    markPlayed: true,
    signalDeltaCount: 1,
  });
  saveFeedPreferencesState(next);
}

export function recordFeedQuit(
  map: GameMap,
  elapsedMs: number,
  reachedCheckpoint1: boolean,
  hasCheckpoints: boolean
): void {
  if (elapsedMs >= 20000) {
    recordFeedTimePlayed(map, elapsedMs);
    return;
  }
  const state = getFeedPreferencesState();
  let penalty = 0;
  if (elapsedMs < 6000) {
    penalty -= 3.8; // Instant quit
  } else if (elapsedMs < 12000) {
    penalty -= 2.2; // Very low play time
  }
  if (!reachedCheckpoint1 && hasCheckpoints) {
    penalty -= 1.6; // Left before checkpoint 1
  }
  if (penalty === 0) return;

  const next = applySignalDelta(state, map, penalty, {
    markSkipCooldown: elapsedMs < 8000,
    markPlayed: true,
    signalDeltaCount: 1,
  });
  saveFeedPreferencesState(next);
}

// ---------- Scoring & Ranking Engine ----------

function computePositiveSimilarity(
  f: ExtractedMapFeatures,
  mapId: string,
  state: FeedPreferencesState
): number {
  if (state.positiveMapProfiles.length === 0) return 0;
  let bestSim = 0;
  for (const snap of state.positiveMapProfiles.slice(0, 12)) {
    if (snap.mapId === mapId) continue;
    let sim = 0;
    if (snap.theme === f.theme) sim += 4.5;
    if (snap.difficulty === f.difficulty) sim += 3.0;
    if (snap.lengthBucket === f.lengthBucket) sim += 2.2;
    if (snap.isAi === f.isAi) sim += 1.5;
    if (snap.creatorKey && f.creatorKeys.includes(snap.creatorKey)) sim += 6.0;
    const sharedStyles = snap.styles.filter((s) => f.styles.includes(s)).length;
    sim += sharedStyles * 3.2;
    if (sim > bestSim) bestSim = sim;
  }
  return bestSim;
}

function computeColdStartScore(map: GameMap, f: ExtractedMapFeatures): number {
  const plays = Math.max(0, Number(map.playCount || 0));
  const clears = Math.max(0, Number(map.clearCount || 0));
  const likes = Math.max(0, Number(map.likesCount || 0));
  const popularityScore = Math.min(28, Math.log1p(plays + clears * 1.5) * 4.2);
  const ratingScore = Math.min(26, likes * 2.4 + (plays > 2 ? f.clearRate * 10 : 4));
  const trendingScore = Math.max(0, 14 - Math.min(14, f.recencyHours / 18)) + Math.min(10, clears * 0.6);
  const aiPickScore = f.isAi ? 9 : 0;
  const officialCubioBoost = (map.authorName || '').toLowerCase() === 'cubio' ? 7 : 0;
  return popularityScore + ratingScore + trendingScore + aiPickScore + officialCubioBoost;
}

export function scoreMapForMyFeed(
  map: GameMap,
  stateInput?: FeedPreferencesState
): { score: number; reason: string; primaryTag: string; features: ExtractedMapFeatures } {
  const state = stateInput || getFeedPreferencesState();
  const f = extractMapFeatures(map);
  const coldStart = isColdStartFeed(state);

  const baseQuality = computeColdStartScore(map, f);

  let prefScore = 0;
  prefScore += (state.difficultyScores[f.difficulty] || 0) * 1.45;
  prefScore += (state.lengthScores[f.lengthBucket] || 0) * 1.15;
  prefScore += (state.themeScores[f.theme] || 0) * 1.65;
  prefScore += (f.isAi ? state.originScores.ai : state.originScores.human) * 1.2;

  let topStyleScore = 0;
  let topStyle: MapStyleKind = f.styles[0] || 'precision';
  for (const s of f.styles) {
    const w = state.styleScores[s] || 0;
    prefScore += w * 1.3;
    if (w > topStyleScore) {
      topStyleScore = w;
      topStyle = s;
    }
  }

  let creatorBoost = 0;
  let isFollowed = false;
  for (const ck of f.creatorKeys) {
    creatorBoost = Math.max(creatorBoost, (state.creatorScores[ck] || 0) * 1.8);
    if (state.followedCreators[ck]) {
      isFollowed = true;
    }
  }
  if (isFollowed) creatorBoost += 18;
  prefScore += creatorBoost;

  const similarBoost = computePositiveSimilarity(f, map.id, state);
  prefScore += similarBoost * 1.35;
  prefScore += state.mapAffinityAdjust[map.id] || 0;

  if (state.favoritedMapIds.includes(map.id)) prefScore += 8;
  if (state.likedMapIds.includes(map.id)) prefScore += 4;

  const skipTs = state.dislikedMapIds[map.id] || 0;
  let skipPenalty = 0;
  if (skipTs > 0) {
    const hoursAgo = (Date.now() - skipTs) / 3600000;
    if (hoursAgo < 48) {
      skipPenalty = 36 * Math.max(0.25, 1 - hoursAgo / 48);
    }
  }

  const totalScore = coldStart
    ? baseQuality + prefScore * 0.4 - skipPenalty
    : baseQuality * 0.45 + prefScore - skipPenalty;

  const styleLabels: Record<MapStyleKind, string> = {
    puzzle: 'Puzzle',
    speedrun: 'Speedrun',
    precision: 'Precision',
    story: 'Story',
  };
  const primaryTag = styleLabels[topStyle] || f.theme;

  let reason = 'Recommended for you';
  if (coldStart) {
    if (f.isAi) reason = 'Cubio AI Pick';
    else if ((map.likesCount || 0) >= 3) reason = 'Top-rated community level';
    else if ((map.playCount || 0) >= 5) reason = 'Popular player favorite';
    else reason = 'Trending starter pick';
  } else if (isFollowed) {
    reason = `From creator you follow: ${f.creatorDisplay}`;
  } else if (similarBoost >= 7.5) {
    reason = 'Similar to maps you enjoyed';
  } else if ((state.themeScores[f.theme] || 0) >= 4) {
    reason = `Matches your ${f.theme} preference`;
  } else if (topStyleScore >= 4) {
    reason = `Fits your ${styleLabels[topStyle].toLowerCase()} play style`;
  } else if (f.isAi && state.originScores.ai >= 3) {
    reason = 'Cubio AI Pick for your feed';
  } else if ((state.difficultyScores[f.difficulty] || 0) >= 4) {
    reason = `${f.difficulty} challenge match`;
  }

  return { score: totalScore, reason, primaryTag, features: f };
}

export function rankMapsByFeedCategory(
  maps: GameMap[],
  category: FeedCategory,
  options?: { excludeIds?: Set<string> }
): FeedRankedItem[] {
  const state = getFeedPreferencesState();
  const coldStart = isColdStartFeed(state);
  const exclude = options?.excludeIds;

  const pool = maps.filter((m) => m && m.verified && (!exclude || !exclude.has(m.id)));
  const verifiedOrAll = pool.length > 0 ? pool : maps.filter((m) => m && (!exclude || !exclude.has(m.id)));
  const candidates = verifiedOrAll.filter((m) => !state.playedMapIds[m.id]);
  if (candidates.length === 0) {
    return [];
  }

  // Precompute creator total quality for Top Creators tab
  const creatorPrestige = new Map<string, number>();
  for (const m of candidates) {
    const f = extractMapFeatures(m);
    const val = (m.likesCount || 0) * 3 + (m.clearCount || 0) * 1.5 + (m.playCount || 0) * 0.4 + 2;
    for (const ck of f.creatorKeys) {
      creatorPrestige.set(ck, (creatorPrestige.get(ck) || 0) + val);
    }
  }

  const ranked: FeedRankedItem[] = [];

  for (const m of candidates) {
    const base = scoreMapForMyFeed(m, state);
    const f = base.features;
    const plays = Math.max(0, Number(m.playCount || 0));
    const clears = Math.max(0, Number(m.clearCount || 0));
    const likes = Math.max(0, Number(m.likesCount || 0));

    if (category === 'my_feed') {
      ranked.push({
        map: m,
        score: base.score,
        reason: base.reason,
        primaryTag: base.primaryTag,
        features: f,
      });
    } else if (category === 'trending') {
      const momentum =
        plays * 1.2 +
        clears * 2.1 +
        likes * 3.8 +
        Math.max(0, 32 - Math.min(32, f.recencyHours * 0.45));
      ranked.push({
        map: m,
        score: momentum + base.score * 0.25,
        reason: plays >= 5 ? `${plays} plays · ${likes} likes` : 'Gaining momentum now',
        primaryTag: base.primaryTag,
        features: f,
      });
    } else if (category === 'cubio_ai') {
      if (!f.isAi && (m.authorName || '').toLowerCase() !== 'cubio') continue;
      ranked.push({
        map: m,
        score: base.score + (m.isDailyLevel ? 14 : 6),
        reason: m.isDailyLevel ? 'Daily Cloud AI showcase' : 'Cubio AI Pick',
        primaryTag: 'AI Pick',
        features: f,
      });
    } else if (category === 'hidden_gems') {
      if (plays > 40) continue;
      const quality =
        likes * 4.5 +
        (clears > 0 ? 12 : 2) +
        f.clearRate * 14 +
        Math.max(0, 18 - plays * 0.4);
      ranked.push({
        map: m,
        score: quality + base.score * 0.35,
        reason: likes > 0 ? `${likes} likes · Low play count gem` : 'Undiscovered course',
        primaryTag: 'Hidden Gem',
        features: f,
      });
    } else if (category === 'similar') {
      const sim = computePositiveSimilarity(f, m.id, state);
      const effectiveSim = coldStart ? base.score : sim * 2.2 + base.score * 0.35;
      if (!coldStart && sim <= 0 && (state.mapAffinityAdjust[m.id] || 0) <= 0) {
        // Still allow gentle fallback at bottom so infinite scroll stays full
        ranked.push({
          map: m,
          score: effectiveSim - 20,
          reason: base.reason,
          primaryTag: base.primaryTag,
          features: f,
        });
      } else {
        const matchedSnap = state.positiveMapProfiles.find(
          (s) => s.theme === f.theme || s.styles.some((st) => f.styles.includes(st))
        );
        ranked.push({
          map: m,
          score: effectiveSim,
          reason: matchedSnap
            ? `Similar to ${matchedSnap.title}`
            : 'Matched to maps you enjoy',
          primaryTag: base.primaryTag,
          features: f,
        });
      }
    } else if (category === 'top_creators') {
      let prestige = 0;
      let followed = false;
      for (const ck of f.creatorKeys) {
        prestige = Math.max(prestige, creatorPrestige.get(ck) || 0);
        if (state.followedCreators[ck]) followed = true;
      }
      ranked.push({
        map: m,
        score: prestige + (followed ? 45 : 0) + base.score * 0.25,
        reason: followed
          ? `Creator you follow: ${f.creatorDisplay}`
          : `Top builder: ${f.creatorDisplay}`,
        primaryTag: f.creatorDisplay,
        features: f,
      });
    } else if (category === 'newly_published') {
      const createdMs = Date.parse(m.createdAt || '') || 0;
      const freshnessScore = createdMs > 0 ? createdMs / 10000000 : 0;
      ranked.push({
        map: m,
        score: freshnessScore + base.score * 0.05,
        reason: f.recencyHours < 24 ? 'Published today' : 'Recent community upload',
        primaryTag: f.theme,
        features: f,
      });
    }
  }

  // Fallback if category filter returned empty (e.g. cubio_ai or hidden_gems)
  if (ranked.length === 0 && candidates.length > 0) {
    return candidates
      .map((m) => {
        const b = scoreMapForMyFeed(m, state);
        return {
          map: m,
          score: b.score,
          reason: b.reason,
          primaryTag: b.primaryTag,
          features: b.features,
        };
      })
      .sort((a, b) => b.score - a.score);
  }

  return ranked.sort((a, b) => b.score - a.score);
}

export function getSimilarMapsToMap(
  targetMap: GameMap,
  candidateMaps: GameMap[],
  limit = 4
): FeedRankedItem[] {
  const state = getFeedPreferencesState();
  const targetFeat = extractMapFeatures(targetMap);

  const scored: FeedRankedItem[] = [];
  for (const m of candidateMaps) {
    if (!m || m.id === targetMap.id || !m.verified || state.playedMapIds[m.id]) continue;
    const f = extractMapFeatures(m);
    let sim = 0;
    const matchReasons: string[] = [];

    if (f.theme === targetFeat.theme) {
      sim += 12;
      matchReasons.push(`Same ${f.theme} theme`);
    }
    if (f.difficulty === targetFeat.difficulty) {
      sim += 8;
      matchReasons.push(`${f.difficulty} difficulty`);
    }
    if (f.lengthBucket === targetFeat.lengthBucket) {
      sim += 5;
    }
    if (f.isAi === targetFeat.isAi) {
      sim += 3;
    }
    if (
      targetFeat.primaryCreatorKey &&
      f.creatorKeys.includes(targetFeat.primaryCreatorKey)
    ) {
      sim += 11;
      matchReasons.push(`By ${f.creatorDisplay}`);
    }
    const sharedStyles = f.styles.filter((s) => targetFeat.styles.includes(s));
    sim += sharedStyles.length * 7;

    const feedRes = scoreMapForMyFeed(m, state);
    const total = sim * 1.4 + feedRes.score * 0.35;

    scored.push({
      map: m,
      score: total,
      reason: matchReasons[0] || feedRes.reason,
      primaryTag: feedRes.primaryTag,
      features: f,
    });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function pickNextRandomMapFromFeed(
  allMaps: GameMap[],
  excludeIds?: string[]
): GameMap | null {
  const excluded = new Set(excludeIds || []);
  const state = getFeedPreferencesState();
  const unplayed = allMaps.filter((m) => m && !excluded.has(m.id) && !state.playedMapIds[m.id]);
  const notExcluded = allMaps.filter((m) => m && !excluded.has(m.id));
  const pool = unplayed.length > 0 ? unplayed : notExcluded.length > 0 ? notExcluded : allMaps;
  if (pool.length === 0) return null;

  const ranked = pool
    .map((m) => ({
      map: m,
      score: scoreMapForMyFeed(m, state).score,
      playedAt: state.playedMapIds[m.id] || 0,
    }))
    .sort((a, b) => {
      if (unplayed.length === 0 && a.playedAt !== b.playedAt) {
        return a.playedAt - b.playedAt;
      }
      return b.score - a.score;
    });

  // Pick using temperature-weighted sampling from top candidates so skips visibly adapt the feed while keeping variety
  const topSlice = ranked.slice(0, Math.min(12, ranked.length));
  const minScore = topSlice[topSlice.length - 1]?.score ?? 0;
  const weights = topSlice.map((item, idx) =>
    Math.max(1, (item.score - minScore + 6) * (1 + (topSlice.length - idx) * 0.15))
  );
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < topSlice.length; i++) {
    r -= weights[i];
    if (r <= 0) return topSlice[i].map;
  }
  return topSlice[0].map;
}
