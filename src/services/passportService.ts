import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AvatarConfig,
  GameMap,
  GameWorld,
  OwnedPetInstance,
  PetDefinition,
  PlayerPetWallet,
  PlayerProfile,
  PublishedAddon,
  PublishedPlugin,
} from '../types';
import { getStoredAuthSession } from './authService';
import {
  isBtUser,
  isOfficialCubioUser,
  isOfficialZubioUser,
} from './cubioService';
import { hasCompletedCubiomas2026 } from './cubiomasService';
import { DEFAULT_MAPS } from './defaultMaps';
import {
  fetchAllExploreMaps,
  fetchUserMaps,
  fetchWorldRecordsHeldByPlayer,
  getLocalMaps,
  getMyCreatorId,
  isLocalAccountMode,
  isOnlineNow,
} from './mapStorage';
import { getEquippedPetInstances, getPetWallet } from './petService';
import { fetchCommunityAddons } from './addonService';
import { fetchCommunityPlugins, getYourPlugins } from './pluginService';
import { getMyProfile } from './profileService';
import { fetchAllExploreWorlds, getLocalWorlds } from './worldStorage';

const PLAY_HISTORY_STORAGE_PREFIX = 'cag_user_map_plays_v1_';

export interface PassportPlayedMapRecord {
  id: string;
  userId: string;
  userKey: string;
  username: string;
  mapId: string;
  mapTitle: string;
  mapTheme: string;
  mapDifficulty: string;
  authorName: string;
  playsCount: number;
  clearsCount: number;
  bestTimeMs: number;
  firstPlayedAt: string;
  lastPlayedAt: string;
}

export interface PassportRankedMap {
  map: GameMap;
  performanceScore: number;
  clearRatePct: number;
  holdsStandardWr: boolean;
  holdsPetWr: boolean;
}

export interface PassportPlayedMapItem {
  record: PassportPlayedMapRecord;
  map: GameMap;
  isLiveMapAvailable: boolean;
  holdsStandardWr: boolean;
  holdsPetWr: boolean;
}

export interface PassportWorldRecordItem {
  map: GameMap;
  holdsStandardWr: boolean;
  holdsPetWr: boolean;
  bestWrTimeMs: number;
}

export interface PassportTopPageItem {
  pageKey: string;
  pageLabel: string;
  totalViews: number;
  lastViewedAt: string;
}

export interface PassportStatsSummary {
  mapsCreatedCount: number;
  verifiedMapsCreatedCount: number;
  totalPlaysOnMyMaps: number;
  totalClearsOnMyMaps: number;
  totalLikesOnMyMaps: number;
  avgClearRateOnMyMapsPct: number;
  uniqueMapsPlayedCount: number;
  totalPlayRuns: number;
  totalRecordedClears: number;
  profileMapsCleared: number;
  worldRecordsCount: number;
  standardWorldRecordsCount: number;
  petWorldRecordsCount: number;
  worldsCreatedCount: number;
  addonsCreatedCount: number;
  pluginsCreatedCount: number;
  coins: number;
  ownedPetsCount: number;
  equippedPetsCount: number;
  partiesPlayed: number;
  partiesWon: number;
}

export interface PassportData {
  profile: PlayerProfile;
  avatar: AvatarConfig;
  identity: {
    userId: string;
    userKey: string;
    username: string;
    isLocal: boolean;
    isOfficialCubio: boolean;
    isOfficialZubio: boolean;
    isBt: boolean;
    hasCubiomas2026: boolean;
  };
  stats: PassportStatsSummary;
  myMaps: PassportRankedMap[];
  bestPerformingMaps: PassportRankedMap[];
  playedMaps: PassportPlayedMapItem[];
  mostPlayedMaps: PassportPlayedMapItem[];
  worldRecordsHeld: PassportWorldRecordItem[];
  myWorlds: GameWorld[];
  myAddons: PublishedAddon[];
  myPlugins: PublishedPlugin[];
  wallet: PlayerPetWallet;
  equippedPets: { instance: OwnedPetInstance; definition: PetDefinition }[];
  topPages: PassportTopPageItem[];
  loadedAt: string;
}

function shortHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 6);
}

function sanitizeKey(raw: string, maxLen: number): string {
  const trimmed = raw.trim().toLowerCase();
  const clean = trimmed.replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  if (clean && clean === trimmed && clean.length <= maxLen) {
    return clean;
  }
  const suffix = `_${shortHash(trimmed || 'item')}`;
  const head = (clean || 'item').slice(0, Math.max(4, maxLen - suffix.length));
  return `${head}${suffix}`.slice(0, maxLen);
}

export function resolvePassportIdentity(): {
  userId: string;
  userKey: string;
  username: string;
  isLocal: boolean;
} {
  const session = getStoredAuthSession();
  const profile = getMyProfile();
  const myCreatorId = getMyCreatorId();
  const username =
    String(profile?.name || session?.username || profile?.avatar?.name || 'Player')
      .trim()
      .slice(0, 64) || 'Player';
  const userId =
    String(session?.profileId || profile?.id || myCreatorId || `player_${shortHash(username)}`)
      .trim()
      .slice(0, 128) || 'player';
  const userKey = sanitizeKey(username.toLowerCase() || userId, 48);
  const isLocal = Boolean(
    isLocalAccountMode() || profile.isLocalAccount || userId.startsWith('loc_')
  );
  return { userId, userKey, username, isLocal };
}

function getPlayHistoryStorageKey(userKey: string): string {
  return `${PLAY_HISTORY_STORAGE_PREFIX}${userKey || 'player'}`;
}

function readLocalPlayHistory(userKey: string): PassportPlayedMapRecord[] {
  try {
    const raw = localStorage.getItem(getPlayHistoryStorageKey(userKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PassportPlayedMapRecord =>
        Boolean(item && typeof item === 'object' && typeof item.mapId === 'string' && item.mapId)
    );
  } catch {
    return [];
  }
}

function writeLocalPlayHistory(userKey: string, records: PassportPlayedMapRecord[]): void {
  try {
    const sorted = [...records].sort((a, b) => {
      const tb = b.lastPlayedAt ? new Date(b.lastPlayedAt).getTime() : 0;
      const ta = a.lastPlayedAt ? new Date(a.lastPlayedAt).getTime() : 0;
      return tb - ta;
    });
    localStorage.setItem(getPlayHistoryStorageKey(userKey), JSON.stringify(sorted.slice(0, 350)));
  } catch {}
}

function buildPlayDocId(userKey: string, mapId: string): string {
  const safeUser = sanitizeKey(userKey || 'player', 44);
  const safeMap = sanitizeKey(mapId || 'map', 72);
  return `${safeUser}__${safeMap}`.slice(0, 128);
}

export async function recordPassportMapPlay(map: GameMap): Promise<void> {
  if (!map || !map.id) return;
  const identity = resolvePassportIdentity();
  const docId = buildPlayDocId(identity.userKey, map.id);
  const nowIso = new Date().toISOString();

  const existingList = readLocalPlayHistory(identity.userKey);
  const existingIdx = existingList.findIndex((r) => r.mapId === map.id);
  const existing = existingIdx >= 0 ? existingList[existingIdx] : null;

  const updatedLocal: PassportPlayedMapRecord = {
    id: docId,
    userId: identity.userId,
    userKey: identity.userKey,
    username: identity.username,
    mapId: map.id,
    mapTitle: String(map.title || existing?.mapTitle || 'Untitled Map').slice(0, 80),
    mapTheme: String(map.theme || existing?.mapTheme || 'Grassland').slice(0, 60),
    mapDifficulty: String(map.difficulty || existing?.mapDifficulty || 'Normal').slice(0, 24),
    authorName: String(map.authorName || existing?.authorName || 'Creator').slice(0, 64),
    playsCount: Math.max(1, Number(existing?.playsCount || 0) + 1),
    clearsCount: Math.max(0, Number(existing?.clearsCount || 0)),
    bestTimeMs: Math.max(0, Number(existing?.bestTimeMs || 0)),
    firstPlayedAt: existing?.firstPlayedAt || nowIso,
    lastPlayedAt: nowIso,
  };

  if (existingIdx >= 0) {
    existingList[existingIdx] = updatedLocal;
  } else {
    existingList.unshift(updatedLocal);
  }
  writeLocalPlayHistory(identity.userKey, existingList);

  if (identity.isLocal || map.localOnly || !isOnlineNow()) {
    return;
  }

  try {
    const docRef = doc(db, 'user_map_plays', docId);
    const snap = await getDoc(docRef).catch(() => null);
    if (snap && snap.exists()) {
      await setDoc(
        docRef,
        {
          id: docId,
          userId: identity.userId,
          userKey: identity.userKey,
          username: identity.username,
          mapId: map.id,
          mapTitle: updatedLocal.mapTitle,
          mapTheme: updatedLocal.mapTheme,
          mapDifficulty: updatedLocal.mapDifficulty,
          authorName: updatedLocal.authorName,
          playsCount: increment(1),
          lastPlayedAt: nowIso,
        },
        { merge: true }
      );
    } else {
      await setDoc(
        docRef,
        {
          id: docId,
          userId: identity.userId,
          userKey: identity.userKey,
          username: identity.username,
          mapId: map.id,
          mapTitle: updatedLocal.mapTitle,
          mapTheme: updatedLocal.mapTheme,
          mapDifficulty: updatedLocal.mapDifficulty,
          authorName: updatedLocal.authorName,
          playsCount: Math.max(1, updatedLocal.playsCount),
          clearsCount: updatedLocal.clearsCount,
          bestTimeMs: updatedLocal.bestTimeMs,
          firstPlayedAt: updatedLocal.firstPlayedAt,
          lastPlayedAt: nowIso,
        },
        { merge: true }
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `user_map_plays/${docId}`);
  }
}

export async function recordPassportMapClear(
  map: GameMap,
  clearTimeMs: number
): Promise<void> {
  if (!map || !map.id) return;
  const safeClearMs = Math.max(0, Math.round(Number(clearTimeMs || 0)));
  const identity = resolvePassportIdentity();
  const docId = buildPlayDocId(identity.userKey, map.id);
  const nowIso = new Date().toISOString();

  const existingList = readLocalPlayHistory(identity.userKey);
  const existingIdx = existingList.findIndex((r) => r.mapId === map.id);
  const existing = existingIdx >= 0 ? existingList[existingIdx] : null;
  const prevBest = Number(existing?.bestTimeMs || 0);
  const nextBest =
    safeClearMs > 0
      ? prevBest > 0
        ? Math.min(prevBest, safeClearMs)
        : safeClearMs
      : prevBest;

  const updatedLocal: PassportPlayedMapRecord = {
    id: docId,
    userId: identity.userId,
    userKey: identity.userKey,
    username: identity.username,
    mapId: map.id,
    mapTitle: String(map.title || existing?.mapTitle || 'Untitled Map').slice(0, 80),
    mapTheme: String(map.theme || existing?.mapTheme || 'Grassland').slice(0, 60),
    mapDifficulty: String(map.difficulty || existing?.mapDifficulty || 'Normal').slice(0, 24),
    authorName: String(map.authorName || existing?.authorName || 'Creator').slice(0, 64),
    playsCount: Math.max(1, Number(existing?.playsCount || 1)),
    clearsCount: Math.max(1, Number(existing?.clearsCount || 0) + 1),
    bestTimeMs: nextBest,
    firstPlayedAt: existing?.firstPlayedAt || nowIso,
    lastPlayedAt: nowIso,
  };

  if (existingIdx >= 0) {
    existingList[existingIdx] = updatedLocal;
  } else {
    existingList.unshift(updatedLocal);
  }
  writeLocalPlayHistory(identity.userKey, existingList);

  if (identity.isLocal || map.localOnly || !isOnlineNow()) {
    return;
  }

  try {
    const docRef = doc(db, 'user_map_plays', docId);
    const snap = await getDoc(docRef).catch(() => null);
    if (snap && snap.exists()) {
      const data = snap.data() || {};
      const cloudBest = Number(data.bestTimeMs || 0);
      const mergedBest =
        safeClearMs > 0
          ? cloudBest > 0
            ? Math.min(cloudBest, safeClearMs)
            : safeClearMs
          : cloudBest;
      await setDoc(
        docRef,
        {
          id: docId,
          userId: identity.userId,
          userKey: identity.userKey,
          username: identity.username,
          mapId: map.id,
          mapTitle: updatedLocal.mapTitle,
          mapTheme: updatedLocal.mapTheme,
          mapDifficulty: updatedLocal.mapDifficulty,
          authorName: updatedLocal.authorName,
          clearsCount: increment(1),
          bestTimeMs: mergedBest,
          lastPlayedAt: nowIso,
        },
        { merge: true }
      );
    } else {
      await setDoc(
        docRef,
        {
          id: docId,
          userId: identity.userId,
          userKey: identity.userKey,
          username: identity.username,
          mapId: map.id,
          mapTitle: updatedLocal.mapTitle,
          mapTheme: updatedLocal.mapTheme,
          mapDifficulty: updatedLocal.mapDifficulty,
          authorName: updatedLocal.authorName,
          playsCount: updatedLocal.playsCount,
          clearsCount: updatedLocal.clearsCount,
          bestTimeMs: updatedLocal.bestTimeMs,
          firstPlayedAt: updatedLocal.firstPlayedAt,
          lastPlayedAt: nowIso,
        },
        { merge: true }
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `user_map_plays/${docId}`);
  }
}

function hydratePlayRecord(raw: any, fallbackId: string): PassportPlayedMapRecord {
  return {
    id: String(raw?.id || fallbackId),
    userId: String(raw?.userId || ''),
    userKey: String(raw?.userKey || ''),
    username: String(raw?.username || 'Player'),
    mapId: String(raw?.mapId || ''),
    mapTitle: String(raw?.mapTitle || 'Untitled Map'),
    mapTheme: String(raw?.mapTheme || 'Grassland'),
    mapDifficulty: String(raw?.mapDifficulty || 'Normal'),
    authorName: String(raw?.authorName || 'Creator'),
    playsCount: Math.max(0, Number(raw?.playsCount || 0)),
    clearsCount: Math.max(0, Number(raw?.clearsCount || 0)),
    bestTimeMs: Math.max(0, Number(raw?.bestTimeMs || 0)),
    firstPlayedAt: String(raw?.firstPlayedAt || raw?.lastPlayedAt || ''),
    lastPlayedAt: String(raw?.lastPlayedAt || raw?.firstPlayedAt || ''),
  };
}

function mergePlayRecord(
  a: PassportPlayedMapRecord,
  b: PassportPlayedMapRecord
): PassportPlayedMapRecord {
  const timeA = a.lastPlayedAt ? new Date(a.lastPlayedAt).getTime() : 0;
  const timeB = b.lastPlayedAt ? new Date(b.lastPlayedAt).getTime() : 0;
  const newer = timeB >= timeA ? b : a;
  const firstA = a.firstPlayedAt ? new Date(a.firstPlayedAt).getTime() : Number.MAX_SAFE_INTEGER;
  const firstB = b.firstPlayedAt ? new Date(b.firstPlayedAt).getTime() : Number.MAX_SAFE_INTEGER;
  const bestA = a.bestTimeMs > 0 ? a.bestTimeMs : Number.MAX_SAFE_INTEGER;
  const bestB = b.bestTimeMs > 0 ? b.bestTimeMs : Number.MAX_SAFE_INTEGER;
  const minBest = Math.min(bestA, bestB);

  return {
    id: newer.id,
    userId: newer.userId || a.userId || b.userId,
    userKey: newer.userKey || a.userKey || b.userKey,
    username: newer.username || a.username || b.username,
    mapId: newer.mapId,
    mapTitle: newer.mapTitle || a.mapTitle || b.mapTitle,
    mapTheme: newer.mapTheme || a.mapTheme || b.mapTheme,
    mapDifficulty: newer.mapDifficulty || a.mapDifficulty || b.mapDifficulty,
    authorName: newer.authorName || a.authorName || b.authorName,
    playsCount: Math.max(a.playsCount, b.playsCount),
    clearsCount: Math.max(a.clearsCount, b.clearsCount),
    bestTimeMs: Number.isFinite(minBest) && minBest < Number.MAX_SAFE_INTEGER ? minBest : 0,
    firstPlayedAt:
      firstA <= firstB ? a.firstPlayedAt || b.firstPlayedAt : b.firstPlayedAt || a.firstPlayedAt,
    lastPlayedAt: timeB >= timeA ? b.lastPlayedAt : a.lastPlayedAt,
  };
}

async function fetchPassportPlayHistory(identity: {
  userId: string;
  userKey: string;
  isLocal: boolean;
}): Promise<PassportPlayedMapRecord[]> {
  const byMapId = new Map<string, PassportPlayedMapRecord>();

  for (const localRec of readLocalPlayHistory(identity.userKey)) {
    if (!localRec.mapId) continue;
    byMapId.set(localRec.mapId, localRec);
  }

  if (!identity.isLocal && isOnlineNow()) {
    try {
      const queries = [
        getDocs(
          query(collection(db, 'user_map_plays'), where('userKey', '==', identity.userKey), limit(250))
        ),
      ];
      if (identity.userId && !identity.userId.startsWith('loc_')) {
        queries.push(
          getDocs(
            query(collection(db, 'user_map_plays'), where('userId', '==', identity.userId), limit(250))
          )
        );
      }
      const snaps = await Promise.all(queries);
      snaps.forEach((snap) => {
        snap.forEach((d) => {
          const rec = hydratePlayRecord(d.data(), d.id);
          if (!rec.mapId) return;
          const prev = byMapId.get(rec.mapId);
          byMapId.set(rec.mapId, prev ? mergePlayRecord(prev, rec) : rec);
        });
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'user_map_plays');
    }
  }

  const merged = Array.from(byMapId.values());
  writeLocalPlayHistory(identity.userKey, merged);
  return merged;
}

async function fetchUserTopPages(identity: {
  userKey: string;
  isLocal: boolean;
}): Promise<PassportTopPageItem[]> {
  if (identity.isLocal || !isOnlineNow()) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'page_views'), where('userKey', '==', identity.userKey), limit(200))
    );
    const byPage = new Map<string, PassportTopPageItem>();
    snap.forEach((d) => {
      const data = d.data() || {};
      const pageKey = String(data.pageKey || '').trim();
      const pageLabel = String(data.pageLabel || pageKey || 'Page').trim();
      if (!pageKey) return;
      const count = Math.max(0, Number(data.count || 0));
      const lastViewedAt = String(data.lastViewedAt || '');
      const prev = byPage.get(pageKey);
      if (prev) {
        prev.totalViews += count;
        if (lastViewedAt && (!prev.lastViewedAt || lastViewedAt > prev.lastViewedAt)) {
          prev.lastViewedAt = lastViewedAt;
        }
      } else {
        byPage.set(pageKey, {
          pageKey,
          pageLabel,
          totalViews: count,
          lastViewedAt,
        });
      }
    });
    return Array.from(byPage.values())
      .sort((a, b) => b.totalViews - a.totalViews)
      .slice(0, 12);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'page_views');
    return [];
  }
}

function isGenericPlayerName(name: string): boolean {
  const n = name.trim().toLowerCase();
  return (
    !n ||
    n === 'player' ||
    n === 'white square' ||
    n === 'anonymous' ||
    n === 'creator' ||
    n === 'community creator' ||
    n === 'visitor'
  );
}

function isGenericPlayerId(id: string): boolean {
  const c = id.trim().toLowerCase();
  return !c || c === 'unknown' || c === 'imported' || c === 'system' || c === 'builtin' || c === 'player';
}

function matchesUserOwnership(
  itemAuthorId: string | undefined,
  itemAuthorName: string | undefined,
  identity: { userId: string; username: string },
  collaboratorIds?: string[]
): boolean {
  const myId = identity.userId.trim();
  const myNameLower = identity.username.trim().toLowerCase();

  if (!isGenericPlayerId(myId)) {
    if ((itemAuthorId || '').trim() === myId) return true;
    if (Array.isArray(collaboratorIds) && collaboratorIds.includes(myId)) return true;
  }
  if (!isGenericPlayerName(myNameLower)) {
    if ((itemAuthorName || '').trim().toLowerCase() === myNameLower) return true;
  }
  return false;
}

function buildFallbackMapFromRecord(rec: PassportPlayedMapRecord): GameMap {
  return {
    id: rec.mapId,
    title: rec.mapTitle || 'Untitled Map',
    description: `Played ${rec.playsCount} ${rec.playsCount === 1 ? 'time' : 'times'}`,
    authorName: rec.authorName || 'Creator',
    authorId: '',
    elements: [
      { id: 'f_spawn', type: 'spawn', x: 80, y: 360, width: 32, height: 32 },
      { id: 'f_ground', type: 'ground', x: 0, y: 400, width: 640, height: 80 },
      { id: 'f_flag', type: 'flag', x: 520, y: 336, width: 32, height: 64 },
    ],
    verified: true,
    playCount: rec.playsCount,
    clearCount: rec.clearsCount,
    likesCount: 0,
    difficulty: (['Easy', 'Normal', 'Hard', 'Insane'].includes(rec.mapDifficulty)
      ? rec.mapDifficulty
      : 'Normal') as GameMap['difficulty'],
    theme: rec.mapTheme || 'Grassland',
    createdAt: rec.firstPlayedAt || rec.lastPlayedAt || new Date().toISOString(),
  };
}

export async function fetchPassportData(forceRefresh = false): Promise<PassportData> {
  const profile = getMyProfile();
  const avatar = profile.avatar;
  const identity = resolvePassportIdentity();

  const [
    userMapsRaw,
    exploreMapsRaw,
    exploreWorldsRaw,
    communityAddonsRaw,
    communityPluginsRaw,
    wrMapsRaw,
    playHistory,
    topPages,
  ] = await Promise.all([
    fetchUserMaps(identity.username, identity.userId).catch(() => []),
    fetchAllExploreMaps(forceRefresh).catch(() => []),
    fetchAllExploreWorlds(forceRefresh).catch(() => []),
    fetchCommunityAddons().catch(() => []),
    fetchCommunityPlugins(forceRefresh).catch(() => []),
    fetchWorldRecordsHeldByPlayer(identity.userId, identity.username).catch(() => []),
    fetchPassportPlayHistory(identity),
    fetchUserTopPages(identity),
  ]);

  const localMaps = getLocalMaps();
  const localWorlds = getLocalWorlds();
  const localPlugins = getYourPlugins();
  const wallet = getPetWallet();
  const equippedPets = getEquippedPetInstances();

  // Build lookup map of all known GameMap objects so every reference stays hydrated
  const mapCatalog = new Map<string, GameMap>();
  for (const m of DEFAULT_MAPS) mapCatalog.set(m.id, m);
  for (const m of exploreMapsRaw) mapCatalog.set(m.id, m);
  for (const m of localMaps) mapCatalog.set(m.id, m);
  for (const m of userMapsRaw) mapCatalog.set(m.id, m);
  for (const m of wrMapsRaw) mapCatalog.set(m.id, m);

  // Merge user-authored & collaborated maps cleanly
  const myMapsById = new Map<string, GameMap>();
  for (const m of userMapsRaw) myMapsById.set(m.id, m);
  for (const m of localMaps) {
    if (matchesUserOwnership(m.authorId, m.authorName, identity, m.collaboratorIds)) {
      myMapsById.set(m.id, m);
    }
  }
  for (const m of exploreMapsRaw) {
    if (matchesUserOwnership(m.authorId, m.authorName, identity, m.collaboratorIds)) {
      myMapsById.set(m.id, m);
    }
  }

  const checkHoldsStandardWr = (m: GameMap): boolean => {
    if (!m.worldRecordTimeMs || m.worldRecordTimeMs <= 0) return false;
    return matchesUserOwnership(m.worldRecordHolderId, m.worldRecordHolderName, identity);
  };

  const checkHoldsPetWr = (m: GameMap): boolean => {
    if (!m.petWorldRecordTimeMs || m.petWorldRecordTimeMs <= 0) return false;
    return matchesUserOwnership(m.petWorldRecordHolderId, m.petWorldRecordHolderName, identity);
  };

  const myMaps: PassportRankedMap[] = Array.from(myMapsById.values())
    .map((m) => {
      const plays = Math.max(0, Number(m.playCount || 0));
      const clears = Math.max(0, Number(m.clearCount || 0));
      const likes = Math.max(0, Number(m.likesCount || 0));
      const holdsStandardWr = checkHoldsStandardWr(m);
      const holdsPetWr = checkHoldsPetWr(m);
      const clearRatePct = plays > 0 ? Math.min(100, Math.round((clears / plays) * 100)) : 0;
      const performanceScore =
        plays * 2 +
        clears * 4 +
        likes * 6 +
        (m.verified ? 10 : 0) +
        (holdsStandardWr || holdsPetWr ? 25 : 0);
      return {
        map: m,
        performanceScore,
        clearRatePct,
        holdsStandardWr,
        holdsPetWr,
      };
    })
    .sort((a, b) => {
      const ta = a.map.createdAt ? new Date(a.map.createdAt).getTime() : 0;
      const tb = b.map.createdAt ? new Date(b.map.createdAt).getTime() : 0;
      return tb - ta;
    });

  const bestPerformingMaps = [...myMaps].sort((a, b) => {
    if (b.performanceScore !== a.performanceScore) {
      return b.performanceScore - a.performanceScore;
    }
    if ((b.map.playCount || 0) !== (a.map.playCount || 0)) {
      return (b.map.playCount || 0) - (a.map.playCount || 0);
    }
    if ((b.map.likesCount || 0) !== (a.map.likesCount || 0)) {
      return (b.map.likesCount || 0) - (a.map.likesCount || 0);
    }
    return (b.map.clearCount || 0) - (a.map.clearCount || 0);
  });

  // Hydrate played maps list
  const playedMaps: PassportPlayedMapItem[] = playHistory
    .filter((rec) => Boolean(rec.mapId))
    .map((rec) => {
      const liveMap = mapCatalog.get(rec.mapId);
      const hydrated = liveMap || buildFallbackMapFromRecord(rec);
      return {
        record: rec,
        map: hydrated,
        isLiveMapAvailable: Boolean(liveMap),
        holdsStandardWr: checkHoldsStandardWr(hydrated),
        holdsPetWr: checkHoldsPetWr(hydrated),
      };
    })
    .sort((a, b) => {
      const tb = b.record.lastPlayedAt ? new Date(b.record.lastPlayedAt).getTime() : 0;
      const ta = a.record.lastPlayedAt ? new Date(a.record.lastPlayedAt).getTime() : 0;
      return tb - ta;
    });

  const mostPlayedMaps = [...playedMaps].sort((a, b) => {
    if (b.record.playsCount !== a.record.playsCount) {
      return b.record.playsCount - a.record.playsCount;
    }
    if (b.record.clearsCount !== a.record.clearsCount) {
      return b.record.clearsCount - a.record.clearsCount;
    }
    const tb = b.record.lastPlayedAt ? new Date(b.record.lastPlayedAt).getTime() : 0;
    const ta = a.record.lastPlayedAt ? new Date(a.record.lastPlayedAt).getTime() : 0;
    return tb - ta;
  });

  // World Records held (Standard + Pet WRs merged)
  const wrMapById = new Map<string, GameMap>();
  for (const m of wrMapsRaw) wrMapById.set(m.id, m);
  for (const m of mapCatalog.values()) {
    if (checkHoldsStandardWr(m) || checkHoldsPetWr(m)) {
      wrMapById.set(m.id, m);
    }
  }

  const worldRecordsHeld: PassportWorldRecordItem[] = Array.from(wrMapById.values())
    .map((m) => {
      const holdsStandardWr = checkHoldsStandardWr(m);
      const holdsPetWr = checkHoldsPetWr(m);
      const candidates = [
        holdsStandardWr ? Number(m.worldRecordTimeMs || 0) : 0,
        holdsPetWr ? Number(m.petWorldRecordTimeMs || 0) : 0,
      ].filter((t) => t > 0);
      return {
        map: m,
        holdsStandardWr,
        holdsPetWr,
        bestWrTimeMs: candidates.length > 0 ? Math.min(...candidates) : 0,
      };
    })
    .filter((w) => w.holdsStandardWr || w.holdsPetWr)
    .sort((a, b) => a.bestWrTimeMs - b.bestWrTimeMs);

  // Worlds created
  const myWorldsById = new Map<string, GameWorld>();
  for (const w of localWorlds) {
    if (matchesUserOwnership(w.authorId, w.authorName, identity)) {
      myWorldsById.set(w.id, w);
    }
  }
  for (const w of exploreWorldsRaw) {
    if (matchesUserOwnership(w.authorId, w.authorName, identity)) {
      myWorldsById.set(w.id, w);
    }
  }
  const myWorlds = Array.from(myWorldsById.values()).sort((a, b) => {
    const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
    const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
    return tb - ta;
  });

  // Add-ons created
  const myAddons = communityAddonsRaw
    .filter((a) => matchesUserOwnership(a.authorId, a.authorName, identity))
    .sort((a, b) => (b.likesCount || 0) + (b.installCount || 0) - ((a.likesCount || 0) + (a.installCount || 0)));

  // Plugins created
  const myPluginsById = new Map<string, PublishedPlugin>();
  for (const p of localPlugins) myPluginsById.set(p.id, p);
  for (const p of communityPluginsRaw) {
    if (matchesUserOwnership(p.authorId, p.authorName, identity)) {
      myPluginsById.set(p.id, p);
    }
  }
  const myPlugins = Array.from(myPluginsById.values());

  // Totals
  const totalPlaysOnMyMaps = myMaps.reduce((s, item) => s + Number(item.map.playCount || 0), 0);
  const totalClearsOnMyMaps = myMaps.reduce((s, item) => s + Number(item.map.clearCount || 0), 0);
  const totalLikesOnMyMaps = myMaps.reduce((s, item) => s + Number(item.map.likesCount || 0), 0);
  const avgClearRateOnMyMapsPct =
    totalPlaysOnMyMaps > 0
      ? Math.min(100, Math.round((totalClearsOnMyMaps / totalPlaysOnMyMaps) * 100))
      : 0;

  const totalPlayRuns = playedMaps.reduce((s, item) => s + item.record.playsCount, 0);
  const totalRecordedClears = playedMaps.reduce((s, item) => s + item.record.clearsCount, 0);

  return {
    profile,
    avatar,
    identity: {
      ...identity,
      isOfficialCubio: isOfficialCubioUser(identity.username, identity.userId),
      isOfficialZubio: isOfficialZubioUser(identity.username, identity.userId),
      isBt: isBtUser(identity.username, identity.userId),
      hasCubiomas2026: hasCompletedCubiomas2026(),
    },
    stats: {
      mapsCreatedCount: myMaps.length,
      verifiedMapsCreatedCount: myMaps.filter((m) => m.map.verified).length,
      totalPlaysOnMyMaps,
      totalClearsOnMyMaps,
      totalLikesOnMyMaps,
      avgClearRateOnMyMapsPct,
      uniqueMapsPlayedCount: playedMaps.length,
      totalPlayRuns,
      totalRecordedClears,
      profileMapsCleared: Math.max(Number(profile.mapsCleared || 0), totalRecordedClears),
      worldRecordsCount: worldRecordsHeld.length,
      standardWorldRecordsCount: worldRecordsHeld.filter((w) => w.holdsStandardWr).length,
      petWorldRecordsCount: worldRecordsHeld.filter((w) => w.holdsPetWr).length,
      worldsCreatedCount: myWorlds.length,
      addonsCreatedCount: myAddons.length,
      pluginsCreatedCount: myPlugins.length,
      coins: Number(wallet.coins || 0),
      ownedPetsCount: wallet.ownedPets.length,
      equippedPetsCount: equippedPets.length,
      partiesPlayed: Number(profile.partiesPlayed || 0),
      partiesWon: Number(profile.partiesWon || 0),
    },
    myMaps,
    bestPerformingMaps,
    playedMaps,
    mostPlayedMaps,
    worldRecordsHeld,
    myWorlds,
    myAddons,
    myPlugins,
    wallet,
    equippedPets,
    topPages,
    loadedAt: new Date().toISOString(),
  };
}
