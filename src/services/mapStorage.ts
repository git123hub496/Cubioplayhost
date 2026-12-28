import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  increment,
  collection,
  getDocs,
  deleteDoc,
  deleteField,
  arrayUnion,
  arrayRemove,
  query,
  where,
  runTransaction,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CustomTheme,
  GameMap,
  LevelElement,
  MapCollaborator,
  MapMusicConfig,
  RemixedFromInfo,
  ThemeZone,
  WorldRecordClaimResult,
} from '../types';
import { DEFAULT_MAPS } from './defaultMaps';
import { getPaperWhiteLevelNumber, getPaperWhiteMapByLevel } from './paperWhiteCampaign';
import { getNewWorldLevelNumber, getNewWorldMapByLevel } from './newWorldCampaign';
import { getRetroLevelNumber, getRetroMapByLevel } from './retroCampaign';
import {
  censorMapTitleForDisplay,
  isCensoredMapTitle,
  isPlaceholderOrMissingTitle,
} from './profanityFilter';
import { isMoonLightHillsTheme } from './moonLightHillsRenderer';
import { isAdrianUser, isOfficialCubioUser } from './cubioService';

function isMapAllowedMoonLightHills(map: Pick<GameMap, 'theme' | 'themeZones' | 'authorName' | 'authorId' | 'collaborators'>): boolean {
  const usesMoonLight =
    isMoonLightHillsTheme(map.theme) ||
    Boolean(map.themeZones?.some((z) => isMoonLightHillsTheme(z.theme)));
  if (!usesMoonLight) return true;
  const currentName = getCurrentUsername();
  const currentId = getMyCreatorId();
  if (isAdrianUser(currentName, currentId) || isOfficialCubioUser(currentName, currentId)) {
    return true;
  }
  const authors = getMapAuthorList(map);
  return authors.some((a) => isAdrianUser(a.name, a.id) || isOfficialCubioUser(a.name, a.id));
}

export function formatRecordTimeMs(ms: number): string {
  const safeMs = Math.max(0, Math.round(ms));
  const totalSec = Math.floor(safeMs / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const cs = Math.floor((safeMs % 1000) / 10);
  return `${m > 0 ? `${m}:` : ''}${s < 10 && m > 0 ? '0' : ''}${s}.${cs < 10 ? '0' : ''}${cs}s`;
}

export function getMapAuthorList(
  map: Pick<GameMap, 'authorName' | 'authorId' | 'collaborators'>
): MapCollaborator[] {
  const list: MapCollaborator[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();

  const primaryName = (map.authorName || '').trim();
  const primaryId = (map.authorId || '').trim();
  if (primaryName) {
    list.push({ id: primaryId || 'author', name: primaryName });
    if (primaryId) seenIds.add(primaryId);
    seenNames.add(primaryName.toLowerCase());
  }

  if (Array.isArray(map.collaborators)) {
    for (const c of map.collaborators) {
      if (!c || !c.name) continue;
      const cName = c.name.trim();
      const cId = (c.id || '').trim();
      if (!cName) continue;
      if ((cId && seenIds.has(cId)) || seenNames.has(cName.toLowerCase())) continue;
      list.push({ id: cId || cName, name: cName, ...(c.avatar ? { avatar: c.avatar } : {}) });
      if (cId) seenIds.add(cId);
      seenNames.add(cName.toLowerCase());
    }
  }

  if (list.length === 0) {
    return [{ id: primaryId || 'creator', name: 'Creator' }];
  }
  return list;
}

export function formatMapAuthors(
  map: Pick<GameMap, 'authorName' | 'authorId' | 'collaborators'>
): string {
  const authors = getMapAuthorList(map);
  return authors.map((a) => a.name).join(' and ');
}

function hydrateWorldRecordFields(data: Record<string, any>) {
  const timeNum = Number(data.worldRecordTimeMs || 0);
  const petTimeNum = Number(data.petWorldRecordTimeMs || 0);
  return {
    ...(Number.isFinite(timeNum) && timeNum > 0
      ? {
          worldRecordTimeMs: timeNum,
          ...(data.worldRecordHolderId ? { worldRecordHolderId: String(data.worldRecordHolderId) } : {}),
          ...(data.worldRecordHolderName ? { worldRecordHolderName: String(data.worldRecordHolderName) } : {}),
          ...(data.worldRecordSetAt ? { worldRecordSetAt: String(data.worldRecordSetAt) } : {}),
        }
      : {}),
    ...(Number.isFinite(petTimeNum) && petTimeNum > 0
      ? {
          petWorldRecordTimeMs: petTimeNum,
          ...(data.petWorldRecordHolderId ? { petWorldRecordHolderId: String(data.petWorldRecordHolderId) } : {}),
          ...(data.petWorldRecordHolderName ? { petWorldRecordHolderName: String(data.petWorldRecordHolderName) } : {}),
          ...(data.petWorldRecordPetsLabel ? { petWorldRecordPetsLabel: String(data.petWorldRecordPetsLabel) } : {}),
          ...(data.petWorldRecordSetAt ? { petWorldRecordSetAt: String(data.petWorldRecordSetAt) } : {}),
        }
      : {}),
  };
}

function parseCustomThemeJson(raw: any): CustomTheme | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && typeof parsed.name === 'string') {
      return parsed as CustomTheme;
    }
  } catch {}
  return undefined;
}

function parseThemeZonesJson(raw: any): ThemeZone[] | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter(
        (z) => z && typeof z.id === 'string' && typeof z.x === 'number' && typeof z.theme === 'string'
      ) as ThemeZone[];
    }
  } catch {}
  return undefined;
}

function parseRemixedFromJson(raw: any): RemixedFromInfo | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && typeof parsed.id === 'string' && typeof parsed.title === 'string') {
      return {
        id: parsed.id,
        title: parsed.title,
        authorName: parsed.authorName || 'Creator',
      };
    }
  } catch {}
  return undefined;
}

function parseCollaboratorsJson(raw: any): MapCollaborator[] | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter(
        (c) => c && typeof c.id === 'string' && typeof c.name === 'string'
      ) as MapCollaborator[];
    }
  } catch {}
  return undefined;
}

function parseMusicJson(raw: any): MapMusicConfig | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && typeof parsed.source === 'string') {
      return parsed as MapMusicConfig;
    }
  } catch {}
  return undefined;
}

function serializeMusicJson(music?: MapMusicConfig): string {
  if (!music || music.source === 'none') return '';
  try {
    const json = JSON.stringify(music);
    if (json.length <= 650000) return json;
    return '';
  } catch {
    return '';
  }
}

function hydrateFirestoreMap(id: string, data: Record<string, any>, fallbackAuthor = 'Creator'): GameMap {
  let elements: LevelElement[] = [];
  try {
    elements = data.elementsJson ? JSON.parse(data.elementsJson) : [];
  } catch {
    elements = [];
  }
  const customTheme = parseCustomThemeJson(data.customThemeJson);
  const themeZones = parseThemeZonesJson(data.themeZonesJson);
  const remixedFrom = parseRemixedFromJson(data.remixedFromJson);
  const collaborators = parseCollaboratorsJson(data.collaboratorsJson);
  const music = parseMusicJson(data.musicJson);
  const collaboratorIds = Array.isArray(data.collaboratorIds)
    ? data.collaboratorIds.map((x: any) => String(x)).filter(Boolean)
    : undefined;
  const isSharedCollab =
    Boolean(data.isSharedCollab) ||
    Boolean(data.linkEditEnabled) ||
    Boolean(collaborators && collaborators.length > 1) ||
    Boolean(collaboratorIds && collaboratorIds.length > 1);

  return {
    id,
    title: censorMapTitleForDisplay(data.title, 'Untitled Map'),
    description: data.description || '',
    authorName: data.authorName || fallbackAuthor,
    authorId: data.authorId || 'unknown',
    ...(collaborators ? { collaborators } : {}),
    ...(collaboratorIds ? { collaboratorIds } : {}),
    ...(data.disableBottomDeathLine ? { disableBottomDeathLine: true } : {}),
    ...(isSharedCollab ? { isSharedCollab: true } : {}),
    ...(data.linkEditEnabled ? { linkEditEnabled: true } : {}),
    elements,
    ...(music ? { music } : {}),
    verified: data.verified === true,
    verifiedTimeMs: data.verifiedTimeMs,
    ...hydrateWorldRecordFields(data),
    playCount: data.playCount || 0,
    clearCount: data.clearCount || 0,
    likesCount: data.likesCount || 0,
    difficulty: data.difficulty || 'Normal',
    theme: data.theme || 'Grassland',
    gameMode: data.gameMode || 'classic',
    ...(data.timeLimitSec ? { timeLimitSec: Number(data.timeLimitSec) } : {}),
    ...(customTheme ? { customTheme } : {}),
    ...(themeZones ? { themeZones } : {}),
    ...(remixedFrom ? { remixedFrom } : {}),
    ...(data.remixRootId ? { remixRootId: String(data.remixRootId) } : {}),
    createdAt: data.createdAt || new Date().toISOString(),
    isAiGenerated: Boolean(data.isAiGenerated),
    ...(data.aiPrompt ? { aiPrompt: data.aiPrompt } : {}),
    ...(data.isDailyLevel ? { isDailyLevel: true } : {}),
    ...(data.dailyDateKey ? { dailyDateKey: String(data.dailyDateKey) } : {}),
    ...(data.dailyMechanic ? { dailyMechanic: String(data.dailyMechanic) } : {}),
    ...(data.dailyTwist ? { dailyTwist: String(data.dailyTwist) } : {}),
  };
}

const LOCAL_MAPS_KEY = 'cag_local_saved_maps';
const CACHED_EXPLORE_MAPS_KEY = 'cag_cached_explore_maps';
const PENDING_PUBLISH_QUEUE_KEY = 'cag_pending_publish_queue_v1';
const LIKED_MAPS_KEY = 'cag_liked_maps';
const CREATOR_ID_KEY = 'cag_my_creator_id';

export function isOnlineNow(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

export function isLocalAccountMode(): boolean {
  try {
    const rawAuth = localStorage.getItem('cag_account_auth');
    if (rawAuth) {
      const parsed = JSON.parse(rawAuth);
      if (parsed?.isLocal === true) return true;
      if (typeof parsed?.profileId === 'string' && parsed.profileId.startsWith('loc_')) return true;
    }
  } catch {}
  try {
    const rawProfile = localStorage.getItem('cag_player_profile');
    if (rawProfile) {
      const parsed = JSON.parse(rawProfile);
      if (parsed?.isLocalAccount === true) return true;
      if (typeof parsed?.id === 'string' && parsed.id.startsWith('loc_')) return true;
    }
  } catch {}
  return false;
}

export function getPendingPublishMapIds(): string[] {
  try {
    const raw = localStorage.getItem(PENDING_PUBLISH_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string' && x.length > 0) : [];
  } catch {
    return [];
  }
}

export function isMapPendingPublish(mapId: string): boolean {
  if (!mapId) return false;
  return getPendingPublishMapIds().includes(mapId);
}

function writePendingPublishMapIds(ids: string[]) {
  try {
    const deduped = Array.from(new Set(ids.filter(Boolean)));
    localStorage.setItem(PENDING_PUBLISH_QUEUE_KEY, JSON.stringify(deduped));
    window.dispatchEvent(new CustomEvent('cag_publish_queue_updated'));
  } catch {}
}

function addPendingPublishMapId(mapId: string) {
  if (!mapId) return;
  const current = getPendingPublishMapIds();
  if (!current.includes(mapId)) {
    writePendingPublishMapIds([...current, mapId]);
  } else {
    window.dispatchEvent(new CustomEvent('cag_publish_queue_updated'));
  }
}

function removePendingPublishMapId(mapId: string) {
  if (!mapId) return;
  const current = getPendingPublishMapIds();
  if (current.includes(mapId)) {
    writePendingPublishMapIds(current.filter((id) => id !== mapId));
  }
}

const EXPLORE_CACHE_TTL_MS = 60_000;
let exploreCacheMaps: GameMap[] | null = null;
let exploreCacheTime = 0;
let exploreInFlight: Promise<GameMap[]> | null = null;
let lastMapsCloudError: string | null = null;

function formatFirestoreReadError(err: unknown, subject: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';
  if (
    code === 'resource-exhausted' ||
    raw.toLowerCase().includes('quota exceeded') ||
    raw.toLowerCase().includes('resource-exhausted')
  ) {
    return `Cloud database daily read quota exceeded. Only locally saved and cached ${subject} can be shown until quota resets tomorrow or billing is upgraded.`;
  }
  return `Could not load cloud ${subject} right now. Showing locally saved and cached ${subject}.`;
}

export function getLastMapsCloudError(): string | null {
  return lastMapsCloudError;
}

export function invalidateMapsCloudCache(): void {
  exploreCacheMaps = null;
  exploreCacheTime = 0;
}

export function getCachedExploreMaps(): GameMap[] {
  try {
    const raw = localStorage.getItem(CACHED_EXPLORE_MAPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCachedExploreMaps(maps: GameMap[]): void {
  try {
    // Store up to 80 newest maps in backup cache so localStorage stays well within quota
    const trimmed = maps.slice(0, 80);
    localStorage.setItem(CACHED_EXPLORE_MAPS_KEY, JSON.stringify(trimmed));
  } catch {}
}

// White Square is available, any name is permitted
export function isForbiddenPlayerName(_name: string | undefined): boolean {
  return false;
}

// Stable ID representing this user / account or device
export function getMyCreatorId(): string {
  try {
    const rawAuth = localStorage.getItem('cag_account_auth');
    if (rawAuth) {
      const parsedAuth = JSON.parse(rawAuth);
      if (parsedAuth?.profileId) return parsedAuth.profileId;
    }
  } catch {}
  try {
    const rawProfile = localStorage.getItem('cag_player_profile');
    if (rawProfile) {
      const parsed = JSON.parse(rawProfile);
      if (parsed.id) return parsed.id;
    }
  } catch {}
  let id = localStorage.getItem(CREATOR_ID_KEY);
  if (!id) {
    id = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    localStorage.setItem(CREATOR_ID_KEY, id);
  }
  return id;
}

export function getCurrentUsername(): string {
  try {
    const rawProfile = localStorage.getItem('cag_player_profile');
    if (rawProfile) {
      const parsed = JSON.parse(rawProfile);
      if (parsed.name) return parsed.name;
    }
  } catch {}
  return 'White Square';
}

// Generate a clean 6-character CAG ID e.g. CAG-4K9TZ
export function generateMapId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `CAG-${code}`;
}

// Extract the map code suffix after an optional CAG-/cag- prefix
export function extractMapCode(rawId: string): string {
  let clean = String(rawId || '').trim();
  try {
    clean = decodeURIComponent(clean);
  } catch {}
  clean = clean.replace(/^\/+|\/+$/g, '').trim();
  return clean.replace(/^cag-/i, '');
}

// Build canonical /edit/cag-{code} path for a map ID
export function getMapEditPath(mapId: string): string {
  const code = extractMapCode(mapId);
  return code ? `/edit/cag-${code}` : '/edit';
}

// Produce candidate Firestore/room document IDs from a URL or typed code (handles cag-xxxx and CAG-XXXX)
export function getMapIdCandidates(rawId: string): string[] {
  let clean = String(rawId || '').trim();
  try {
    clean = decodeURIComponent(clean);
  } catch {}
  clean = clean.replace(/^\/+|\/+$/g, '').trim();
  if (!clean) return [];
  const code = clean.replace(/^cag-/i, '');
  const list = [
    clean,
    code ? `CAG-${code.toUpperCase()}` : '',
    code ? `CAG-${code}` : '',
    code ? `cag-${code}` : '',
    code ? `cag-${code.toLowerCase()}` : '',
    code,
    code ? code.toUpperCase() : '',
  ].filter(Boolean);
  return Array.from(new Set(list));
}

export function getLocalMaps(): GameMap[] {
  try {
    const raw = localStorage.getItem(LOCAL_MAPS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

// Save a map ID to the user's ownedMapIds on Firebase Firestore
export async function saveOwnedMapIdToCloud(mapId: string, profileId?: string, username?: string): Promise<void> {
  if (!mapId) return;
  if (isLocalAccountMode()) return;

  // 1. Save to local storage cache
  try {
    const raw = localStorage.getItem('cag_owned_map_ids');
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (!list.includes(mapId)) {
      list.push(mapId);
      localStorage.setItem('cag_owned_map_ids', JSON.stringify(list));
    }
  } catch {}

  const pid = profileId || getMyCreatorId();
  if (pid.startsWith('loc_')) return;
  const uname = username || getCurrentUsername();
  const userDocId = uname.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'player';

  // 2. Persist map ID to Firestore accounts document
  try {
    const accRef = doc(db, 'accounts', userDocId);
    await setDoc(
      accRef,
      {
        username: uname,
        profileId: pid,
        ownedMapIds: arrayUnion(mapId),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    if (pid && pid !== userDocId) {
      const pidRef = doc(db, 'accounts', pid);
      await setDoc(
        pidRef,
        {
          username: uname,
          profileId: pid,
          ownedMapIds: arrayUnion(mapId),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }
  } catch (err) {
    console.warn('Notice saving owned map ID to Firebase:', err);
  }
}

// Fetch all owned map IDs from Firebase Firestore (parallelized)
export async function fetchOwnedMapIdsFromCloud(profileId?: string, username?: string): Promise<string[]> {
  const pid = profileId || getMyCreatorId();
  if (isLocalAccountMode() || pid.startsWith('loc_')) {
    return getLocalMaps()
      .filter((m) => m.authorId === pid)
      .map((m) => m.id);
  }
  const uname = username || getCurrentUsername();
  const userDocId = uname.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'player';

  const collectedMapIds = new Set<string>();

  try {
    const raw = localStorage.getItem('cag_owned_map_ids');
    if (raw) {
      const localIds: string[] = JSON.parse(raw);
      localIds.forEach((id) => collectedMapIds.add(id));
    }
  } catch {}

  try {
    const [snapUser, snapPid, snapMaps] = await Promise.all([
      getDoc(doc(db, 'accounts', userDocId)).catch(() => null),
      pid !== userDocId ? getDoc(doc(db, 'accounts', pid)).catch(() => null) : Promise.resolve(null),
      pid ? getDocs(query(collection(db, 'maps'), where('authorId', '==', pid))).catch(() => null) : Promise.resolve(null),
    ]);

    if (snapUser && snapUser.exists()) {
      const ids = snapUser.data().ownedMapIds;
      if (Array.isArray(ids)) ids.forEach((id: string) => collectedMapIds.add(id));
    }
    if (snapPid && snapPid.exists()) {
      const ids = snapPid.data().ownedMapIds;
      if (Array.isArray(ids)) ids.forEach((id: string) => collectedMapIds.add(id));
    }
    if (snapMaps) {
      snapMaps.forEach((docSnap) => {
        collectedMapIds.add(docSnap.id);
      });
    }
  } catch (err) {
    console.warn('Notice querying owned maps:', err);
  }

  const result = Array.from(collectedMapIds);
  try {
    localStorage.setItem('cag_owned_map_ids', JSON.stringify(result));
  } catch {}
  return result;
}

// Sync all owned maps from Firebase Firestore into local memory/storage (fast parallel sync)
export async function syncUserOwnedMapsFromCloud(profileId?: string, username?: string): Promise<GameMap[]> {
  const localMaps = getLocalMaps();
  const pid = profileId || getMyCreatorId();
  if (!isOnlineNow() || isLocalAccountMode() || pid.startsWith('loc_')) {
    return localMaps;
  }
  const uname = username || getCurrentUsername();
  const userDocId = uname.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'player';

  const pendingSet = new Set(getPendingPublishMapIds());
  const localMapDict = new Map<string, GameMap>();
  localMaps.forEach((m) => localMapDict.set(m.id, m));

  const collectedMapIds = new Set<string>();
  const hydratedById = new Map<string, GameMap>();

  try {
    const raw = localStorage.getItem('cag_owned_map_ids');
    if (raw) {
      const localIds: string[] = JSON.parse(raw);
      localIds.forEach((id) => collectedMapIds.add(id));
    }
  } catch {}

  try {
    const [snapUser, snapPid, snapMaps, snapCollab] = await Promise.all([
      getDoc(doc(db, 'accounts', userDocId)).catch(() => null),
      pid && pid !== userDocId ? getDoc(doc(db, 'accounts', pid)).catch(() => null) : Promise.resolve(null),
      pid ? getDocs(query(collection(db, 'maps'), where('authorId', '==', pid))).catch(() => null) : Promise.resolve(null),
      pid ? getDocs(query(collection(db, 'maps'), where('collaboratorIds', 'array-contains', pid))).catch(() => null) : Promise.resolve(null),
    ]);

    if (snapUser && snapUser.exists()) {
      const ids = snapUser.data().ownedMapIds;
      if (Array.isArray(ids)) ids.forEach((id: string) => collectedMapIds.add(id));
    }
    if (snapPid && snapPid.exists()) {
      const ids = snapPid.data().ownedMapIds;
      if (Array.isArray(ids)) ids.forEach((id: string) => collectedMapIds.add(id));
    }
    const handleCloudSnap = (snap: any) => {
      if (!snap) return;
      snap.forEach((docSnap: any) => {
        collectedMapIds.add(docSnap.id);
        const hydrated = hydrateFirestoreMap(docSnap.id, docSnap.data());
        hydratedById.set(hydrated.id, hydrated);
        if (!pendingSet.has(hydrated.id)) {
          localMapDict.set(hydrated.id, hydrated);
        }
      });
    };
    handleCloudSnap(snapMaps);
    handleCloudSnap(snapCollab);
  } catch (err) {
    console.warn('Notice querying owned maps during sync:', err);
  }

  // Fetch any remaining legacy/collab IDs in parallel batches instead of one-by-one
  const remainingIds = Array.from(collectedMapIds).filter((id) => id && !hydratedById.has(id));
  if (remainingIds.length > 0) {
    const BATCH_SIZE = 12;
    for (let i = 0; i < remainingIds.length; i += BATCH_SIZE) {
      const chunk = remainingIds.slice(i, i + BATCH_SIZE);
      const fetched = await Promise.all(
        chunk.map((mapId) => fetchMapById(mapId).catch(() => null))
      );
      fetched.forEach((mapObj) => {
        if (mapObj) {
          hydratedById.set(mapObj.id, mapObj);
          if (!pendingSet.has(mapObj.id)) {
            localMapDict.set(mapObj.id, mapObj);
          }
        }
      });
    }
  }

  try {
    localStorage.setItem('cag_owned_map_ids', JSON.stringify(Array.from(collectedMapIds)));
  } catch {}

  try {
    const mergedList = Array.from(localMapDict.values());
    localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(mergedList));
    invalidateMapsCloudCache();
    window.dispatchEvent(new CustomEvent('cag_maps_updated'));
  } catch {}

  return Array.from(hydratedById.values());
}

export function saveLocalMap(map: GameMap) {
  try {
    const safeTitle = isCensoredMapTitle(map.title)
      ? censorMapTitleForDisplay(map.title, 'Untitled Map')
      : map.title;
    const isLocalAcc = isLocalAccountMode();
    const myCreatorId = getMyCreatorId();
    const isOwnedByLocal =
      isLocalAcc &&
      (!map.authorId ||
        map.authorId === myCreatorId ||
        map.authorId === 'imported' ||
        map.authorId === 'unknown');
    const sanitizedMap: GameMap = {
      ...map,
      title: safeTitle,
      ...(isOwnedByLocal
        ? {
            authorId: myCreatorId,
            authorName: map.authorName || getCurrentUsername(),
            localOnly: true,
          }
        : {}),
    };
    const maps = getLocalMaps();
    const idx = maps.findIndex((m) => m.id === sanitizedMap.id);
    if (idx >= 0) {
      maps[idx] = sanitizedMap;
    } else {
      maps.unshift(sanitizedMap);
    }
    localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(maps));

    const isTrulyOwnedByCurrentUser =
      sanitizedMap.authorId === myCreatorId ||
      !sanitizedMap.authorId ||
      sanitizedMap.authorId === 'unknown';
    if (isTrulyOwnedByCurrentUser && sanitizedMap.id) {
      const rawOwned = localStorage.getItem('cag_owned_map_ids');
      const ownedList: string[] = rawOwned ? JSON.parse(rawOwned) : [];
      if (!ownedList.includes(sanitizedMap.id)) {
        ownedList.push(sanitizedMap.id);
        localStorage.setItem('cag_owned_map_ids', JSON.stringify(ownedList));
      }
    }

    invalidateMapsCloudCache();
    window.dispatchEvent(new CustomEvent('cag_maps_updated'));
  } catch (err) {
    console.error('Failed to save to local cache', err);
  }
}

// Sync single verified map to cloud without requiring an account
export async function syncMapToCloud(map: GameMap): Promise<string> {
  const mapId = map.id && /^cag-/i.test(map.id) ? map.id : generateMapId();
  if (isLocalAccountMode() || map.localOnly) {
    return mapId;
  }
  if (!map.verified) {
    return mapId;
  }
  if (isPlaceholderOrMissingTitle(map.title, 'map')) {
    throw new Error('Please give your map a custom name before publishing.');
  }
  if (isCensoredMapTitle(map.title)) {
    throw new Error('Map name contains inappropriate language and cannot be published.');
  }
  if (!isMapAllowedMoonLightHills(map)) {
    throw new Error('Moon Light Hills is a Developer Theme and can only be used by the game devs (Adrian_ and Cubio).');
  }
  const myCreatorId = getMyCreatorId();
  const resolvedAuthorId =
    map.authorId && map.authorId !== 'unknown' && map.authorId !== 'imported'
      ? map.authorId
      : myCreatorId;
  const resolvedAuthorName = (map.authorName || getCurrentUsername()).slice(0, 32);

  try {
    const ref = doc(db, 'maps', mapId);
    await setDoc(
      ref,
      {
        title: (map.title || 'Untitled Map').slice(0, 60),
        description: (map.description || '').slice(0, 240),
        authorName: resolvedAuthorName,
        authorId: resolvedAuthorId,
        ...(map.collaborators && map.collaborators.length > 0
          ? { collaboratorsJson: JSON.stringify(map.collaborators).slice(0, 16000) }
          : {}),
        ...(map.collaboratorIds && map.collaboratorIds.length > 0
          ? { collaboratorIds: map.collaboratorIds }
          : {}),
        disableBottomDeathLine: Boolean(map.disableBottomDeathLine),
        isSharedCollab: Boolean(map.isSharedCollab),
        elementsJson: JSON.stringify(map.elements),
        verified: Boolean(map.verified),
        verifiedTimeMs: map.verifiedTimeMs || 0,
        ...(map.worldRecordTimeMs && map.worldRecordTimeMs > 0
          ? {
              worldRecordTimeMs: Number(map.worldRecordTimeMs),
              worldRecordHolderId: (map.worldRecordHolderId || '').slice(0, 128),
              worldRecordHolderName: (map.worldRecordHolderName || '').slice(0, 32),
              worldRecordSetAt: map.worldRecordSetAt || '',
            }
          : {}),
        playCount: map.playCount || 0,
        clearCount: map.clearCount || 0,
        likesCount: map.likesCount || 0,
        difficulty: map.difficulty || 'Normal',
        theme: map.theme || 'Grassland',
        gameMode: map.gameMode || 'classic',
        ...(map.timeLimitSec ? { timeLimitSec: Number(map.timeLimitSec) } : {}),
        customThemeJson: map.customTheme ? JSON.stringify(map.customTheme).slice(0, 4000) : '',
        themeZonesJson: map.themeZones && map.themeZones.length > 0 ? JSON.stringify(map.themeZones).slice(0, 12000) : '',
        musicJson: serializeMusicJson(map.music),
        remixedFromJson: map.remixedFrom ? JSON.stringify(map.remixedFrom).slice(0, 1000) : '',
        remixRootId: (map.remixRootId || '').slice(0, 64),
        createdAt: map.createdAt || new Date().toISOString(),
        isAiGenerated: Boolean(map.isAiGenerated),
        ...(map.aiPrompt ? { aiPrompt: map.aiPrompt.slice(0, 500) } : {}),
      },
      { merge: true }
    );
    if (resolvedAuthorId === myCreatorId) {
      saveOwnedMapIdToCloud(mapId).catch(() => {});
    }
    return mapId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `maps/${mapId}`);
    return mapId;
  }
}

// Sync verified local maps to cloud (unverified drafts and local-account maps stay on device only)
export async function syncLocalMapsToCloud(): Promise<number> {
  if (isLocalAccountMode()) return 0;
  const maps = getLocalMaps();
  let synced = 0;
  for (const m of maps) {
    if (!m.verified || m.localOnly) continue;
    try {
      await syncMapToCloud(m);
      synced++;
    } catch {}
  }
  return synced;
}

export interface PublishMapResult {
  mapId: string;
  queued: boolean;
}

export async function publishMapToCloud(map: GameMap): Promise<PublishMapResult> {
  if (isLocalAccountMode() || map.localOnly) {
    throw new Error(
      'Local accounts cannot publish maps to the cloud. Make your account public in Settings first.'
    );
  }
  if (isPlaceholderOrMissingTitle(map.title, 'map')) {
    throw new Error('Please give your map a custom name before publishing.');
  }
  if (isCensoredMapTitle(map.title)) {
    throw new Error('Map name contains inappropriate language and cannot be published.');
  }
  if (!isMapAllowedMoonLightHills(map)) {
    throw new Error('Moon Light Hills is a Developer Theme and can only be used by the game devs (Adrian_ and Cubio).');
  }
  const mapId = map.id && /^cag-/i.test(map.id) ? map.id : generateMapId();
  const myCreatorId = getMyCreatorId();
  const resolvedAuthorId =
    map.authorId && map.authorId !== 'unknown' && map.authorId !== 'imported'
      ? map.authorId
      : myCreatorId;
  const resolvedAuthorName = (map.authorName || getCurrentUsername() || 'Creator').slice(0, 32);

  const mapData: GameMap = {
    ...map,
    id: mapId,
    authorName: resolvedAuthorName,
    authorId: resolvedAuthorId,
    verified: true,
    createdAt: map.createdAt || new Date().toISOString(),
    playCount: map.playCount || 0,
    clearCount: map.clearCount || 0,
    likesCount: map.likesCount || 0,
  };

  // Always save locally first so the map is playable & preserved offline immediately
  saveLocalMap(mapData);

  if (!isOnlineNow()) {
    addPendingPublishMapId(mapId);
    return { mapId, queued: true };
  }

  try {
    const ref = doc(db, 'maps', mapId);
    await setDoc(
      ref,
      {
        title: (mapData.title || 'Untitled Map').slice(0, 60),
        description: (mapData.description || '').slice(0, 240),
        authorName: resolvedAuthorName,
        authorId: resolvedAuthorId,
        ...(mapData.collaborators && mapData.collaborators.length > 0
          ? { collaboratorsJson: JSON.stringify(mapData.collaborators).slice(0, 16000) }
          : {}),
        ...(mapData.collaboratorIds && mapData.collaboratorIds.length > 0
          ? { collaboratorIds: mapData.collaboratorIds }
          : {}),
        disableBottomDeathLine: Boolean(mapData.disableBottomDeathLine),
        isSharedCollab: Boolean(mapData.isSharedCollab),
        elementsJson: JSON.stringify(mapData.elements),
        verified: true,
        verifiedTimeMs: mapData.verifiedTimeMs || 0,
        ...(mapData.worldRecordTimeMs && mapData.worldRecordTimeMs > 0
          ? {
              worldRecordTimeMs: Number(mapData.worldRecordTimeMs),
              worldRecordHolderId: (mapData.worldRecordHolderId || '').slice(0, 128),
              worldRecordHolderName: (mapData.worldRecordHolderName || '').slice(0, 32),
              worldRecordSetAt: mapData.worldRecordSetAt || '',
            }
          : {}),
        playCount: mapData.playCount,
        clearCount: mapData.clearCount,
        likesCount: mapData.likesCount,
        difficulty: mapData.difficulty || 'Normal',
        theme: mapData.theme || 'Grassland',
        gameMode: mapData.gameMode || 'classic',
        ...(mapData.timeLimitSec ? { timeLimitSec: Number(mapData.timeLimitSec) } : {}),
        customThemeJson: mapData.customTheme ? JSON.stringify(mapData.customTheme).slice(0, 4000) : '',
        themeZonesJson: mapData.themeZones && mapData.themeZones.length > 0 ? JSON.stringify(mapData.themeZones).slice(0, 12000) : '',
        musicJson: serializeMusicJson(mapData.music),
        remixedFromJson: mapData.remixedFrom ? JSON.stringify(mapData.remixedFrom).slice(0, 1000) : '',
        remixRootId: (mapData.remixRootId || '').slice(0, 64),
        createdAt: mapData.createdAt,
        isAiGenerated: Boolean(mapData.isAiGenerated),
        ...(mapData.aiPrompt ? { aiPrompt: mapData.aiPrompt.slice(0, 500) } : {}),
      },
      { merge: true }
    );
    removePendingPublishMapId(mapId);
    if (resolvedAuthorId === myCreatorId) {
      saveOwnedMapIdToCloud(mapId).catch(() => {});
    }
    invalidateMapsCloudCache();
    window.dispatchEvent(new CustomEvent('cag_maps_updated'));
    return { mapId, queued: false };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `maps/${mapId}`);
    addPendingPublishMapId(mapId);
    return { mapId, queued: true };
  }
}

let flushPublishPromise: Promise<{ publishedIds: string[]; remainingIds: string[] }> | null = null;

export async function flushPendingPublishQueue(): Promise<{
  publishedIds: string[];
  remainingIds: string[];
}> {
  if (flushPublishPromise) return flushPublishPromise;

  const run = async () => {
    const queue = getPendingPublishMapIds();
    if (queue.length === 0 || !isOnlineNow() || isLocalAccountMode()) {
      return { publishedIds: [], remainingIds: queue };
    }

    const localMaps = getLocalMaps();
    const publishedIds: string[] = [];

    for (const mapId of queue) {
      const target = localMaps.find((m) => m.id === mapId);
      if (!target) {
        removePendingPublishMapId(mapId);
        continue;
      }
      if (target.localOnly) {
        continue;
      }
      try {
        const res = await publishMapToCloud(target);
        if (!res.queued) {
          publishedIds.push(res.mapId);
        }
      } catch {}
    }

    return {
      publishedIds,
      remainingIds: getPendingPublishMapIds(),
    };
  };

  flushPublishPromise = run().finally(() => {
    flushPublishPromise = null;
  });
  return flushPublishPromise;
}

const GENERIC_EDITOR_NAMES = new Set([
  '',
  'white square',
  'creator',
  'player',
  'imported author',
  'unknown',
]);

export function canUserEditMap(mapData: Partial<GameMap> | null | undefined): boolean {
  if (!mapData) return false;
  const myCreatorId = (getMyCreatorId() || '').trim();
  const myNameLower = (getCurrentUsername() || '').trim().toLowerCase();
  const hasSpecificName = Boolean(myNameLower && !GENERIC_EDITOR_NAMES.has(myNameLower));
  const myNormalizedNameId = hasSpecificName
    ? myNameLower.replace(/[^a-z0-9_-]/g, '_')
    : '';

  if (
    myCreatorId &&
    mapData.authorId &&
    mapData.authorId !== 'unknown' &&
    mapData.authorId !== 'imported' &&
    mapData.authorId === myCreatorId
  ) {
    return true;
  }

  if (Array.isArray(mapData.collaboratorIds)) {
    if (myCreatorId && mapData.collaboratorIds.includes(myCreatorId)) return true;
    if (myNormalizedNameId && mapData.collaboratorIds.includes(myNormalizedNameId)) return true;
  }

  if (Array.isArray(mapData.collaborators)) {
    for (const c of mapData.collaborators) {
      if (!c) continue;
      if (myCreatorId && c.id && c.id === myCreatorId) return true;
      if (myNormalizedNameId && c.id && c.id === myNormalizedNameId) return true;
      const cNameLower = (c.name || '').trim().toLowerCase();
      if (hasSpecificName && cNameLower === myNameLower) return true;
    }
  }

  const authorNameLower = (mapData.authorName || '').trim().toLowerCase();
  if (hasSpecificName && authorNameLower && authorNameLower === myNameLower) {
    return true;
  }

  if (mapData.linkEditEnabled === true && !mapData.localOnly) {
    return true;
  }

  return false;
}

export type EditAccessResult =
  | { status: 'ok'; map: GameMap }
  | { status: 'denied'; title?: string }
  | { status: 'not_found' };

export async function fetchMapForEdit(id: string): Promise<EditAccessResult> {
  const candidatesIds = getMapIdCandidates(id);
  const cleanId = candidatesIds[0] || '';
  if (!cleanId) return { status: 'not_found' };
  const targetCodeLower = extractMapCode(cleanId).toLowerCase();

  const matchesMapId = (m: GameMap) =>
    m.id.toLowerCase() === cleanId.toLowerCase() ||
    (Boolean(targetCodeLower) && extractMapCode(m.id).toLowerCase() === targetCodeLower);

  const builtIn = DEFAULT_MAPS.find(matchesMapId);
  const localMatch = getLocalMaps().find(matchesMapId) || null;

  let liveRoomMap: GameMap | null = null;
  let cloudCollabMap: GameMap | null = null;
  let cloudPublishedMap: GameMap | null = null;

  if (isOnlineNow()) {
    try {
      const collabMod = await import('./mapCollabService');
      const [roomSnap, cloudCollab] = await Promise.all([
        collabMod.fetchCollabRoomSnapshot(cleanId).catch(() => null),
        collabMod.fetchCollabDraftFromCloud(cleanId).catch(() => null),
      ]);
      liveRoomMap = roomSnap;
      cloudCollabMap = cloudCollab;
    } catch {}

    try {
      for (const candidateId of candidatesIds) {
        const snap = await getDoc(doc(db, 'maps', candidateId));
        if (snap.exists()) {
          cloudPublishedMap = hydrateFirestoreMap(snap.id, snap.data());
          break;
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `maps/${cleanId}`);
    }
  }

  const candidates = [liveRoomMap, cloudCollabMap, localMatch, cloudPublishedMap, builtIn].filter(
    (c): c is GameMap => Boolean(c)
  );
  if (candidates.length === 0) {
    return { status: 'not_found' };
  }

  // Merge collaborator metadata from all authoritative sources so invited collaborators never miss access
  const mergedCollabs = new Map<string, MapCollaborator>();
  const mergedCollabIds = new Set<string>();
  for (const c of candidates) {
    if (c.authorId && c.authorId !== 'unknown' && c.authorId !== 'imported') {
      mergedCollabIds.add(c.authorId);
    }
    if (Array.isArray(c.collaboratorIds)) {
      c.collaboratorIds.forEach((cid) => cid && mergedCollabIds.add(String(cid)));
    }
    if (Array.isArray(c.collaborators)) {
      c.collaborators.forEach((col) => {
        if (!col || !col.name) return;
        const key = (col.id || col.name).toLowerCase();
        if (!mergedCollabs.has(key)) mergedCollabs.set(key, col);
      });
    }
  }

  // Prefer the freshest draft across live in-memory WS room, cloud collab doc, and local device copy
  let primary: GameMap = candidates[0];
  if (liveRoomMap && cloudCollabMap) {
    const roomTs = new Date(liveRoomMap.createdAt || 0).getTime();
    const cloudTs = new Date(cloudCollabMap.createdAt || 0).getTime();
    primary = cloudTs >= roomTs ? cloudCollabMap : liveRoomMap;
  }
  if (localMatch && (primary === cloudCollabMap || primary === liveRoomMap)) {
    const primaryTs = new Date(primary.createdAt || 0).getTime();
    const localTs = new Date(localMatch.createdAt || 0).getTime();
    if (localTs > primaryTs && primary.elements.length === 0 && localMatch.elements.length > 0) {
      primary = localMatch;
    }
  } else if (cloudCollabMap && localMatch && !liveRoomMap) {
    const cloudTs = new Date(cloudCollabMap.createdAt || 0).getTime();
    const localTs = new Date(localMatch.createdAt || 0).getTime();
    primary = cloudTs >= localTs ? cloudCollabMap : localMatch;
  } else if (localMatch && cloudPublishedMap && !liveRoomMap && !cloudCollabMap) {
    primary = localMatch.elements.length >= cloudPublishedMap.elements.length ? localMatch : cloudPublishedMap;
  }

  const anyLinkEditEnabled = candidates.some((c) => Boolean(c.linkEditEnabled));
  const anySharedCollab = candidates.some((c) => Boolean(c.isSharedCollab)) || anyLinkEditEnabled;

  const enriched: GameMap = {
    ...primary,
    ...(anySharedCollab ? { isSharedCollab: true } : {}),
    ...(anyLinkEditEnabled ? { linkEditEnabled: true } : {}),
    ...(mergedCollabs.size > 0 ? { collaborators: Array.from(mergedCollabs.values()) } : {}),
    ...(mergedCollabIds.size > 0 ? { collaboratorIds: Array.from(mergedCollabIds) } : {}),
    ...(cloudPublishedMap
      ? {
          verified: Boolean(primary.verified || cloudPublishedMap.verified),
          playCount: Math.max(primary.playCount || 0, cloudPublishedMap.playCount || 0),
          clearCount: Math.max(primary.clearCount || 0, cloudPublishedMap.clearCount || 0),
          likesCount: Math.max(primary.likesCount || 0, cloudPublishedMap.likesCount || 0),
          ...(cloudPublishedMap.worldRecordTimeMs
            ? {
                worldRecordTimeMs: cloudPublishedMap.worldRecordTimeMs,
                worldRecordHolderId: cloudPublishedMap.worldRecordHolderId,
                worldRecordHolderName: cloudPublishedMap.worldRecordHolderName,
                worldRecordSetAt: cloudPublishedMap.worldRecordSetAt,
              }
            : {}),
        }
      : {}),
  };

  if (!canUserEditMap(enriched)) {
    return { status: 'denied', title: enriched.title };
  }

  return { status: 'ok', map: enriched };
}

export async function fetchMapById(id: string, _allowCollabAccess = false): Promise<GameMap | null> {
  const candidatesIds = getMapIdCandidates(id);
  const cleanId = candidatesIds[0] || id;
  const pwLevel = getPaperWhiteLevelNumber(cleanId);
  if (pwLevel !== null) {
    const pwMap = getPaperWhiteMapByLevel(pwLevel);
    if (pwMap) return pwMap;
  }
  const nwLevel = getNewWorldLevelNumber(cleanId);
  if (nwLevel !== null) {
    const nwMap = getNewWorldMapByLevel(nwLevel);
    if (nwMap) return nwMap;
  }
  const retroLevel = getRetroLevelNumber(cleanId);
  if (retroLevel !== null) {
    const retroMap = getRetroMapByLevel(retroLevel);
    if (retroMap) return retroMap;
  }
  const targetCodeLower = extractMapCode(cleanId).toLowerCase();
  const matchesMapId = (m: GameMap) =>
    m.id.toLowerCase() === cleanId.toLowerCase() ||
    (Boolean(targetCodeLower) && extractMapCode(m.id).toLowerCase() === targetCodeLower);

  // 1. Check local device maps (fastest & includes own unverified creations + offline cache)
  const myCreatorId = getMyCreatorId();
  const localMaps = getLocalMaps();
  const rawLocalMatch = localMaps.find(matchesMapId);
  const localMatch =
    rawLocalMatch && rawLocalMatch.localOnly && rawLocalMatch.authorId !== myCreatorId
      ? undefined
      : rawLocalMatch;
  if (localMatch?.localOnly) {
    return localMatch;
  }
  if (localMatch && (!localMatch.verified || !isOnlineNow())) {
    return localMatch;
  }

  if (isOnlineNow()) {
    // 2. Check live in-memory collab room or cloud collab draft (strictly verify access!)
    try {
      const collabMod = await import('./mapCollabService');
      const liveRoomMap = await collabMod.fetchCollabRoomSnapshot(cleanId).catch(() => null);
      if (liveRoomMap && (liveRoomMap.verified || canUserEditMap(liveRoomMap))) {
        return liveRoomMap;
      }
      const cloudDraft = await collabMod.fetchCollabDraftFromCloud(cleanId).catch(() => null);
      if (cloudDraft && (cloudDraft.verified || canUserEditMap(cloudDraft))) {
        return cloudDraft;
      }
    } catch {}

    // 3. Query Firestore for verified/published maps
    try {
      for (const candidateId of candidatesIds) {
        const ref = doc(db, 'maps', candidateId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data();
          const hydrated = hydrateFirestoreMap(snap.id, data);
          const isVerified = data.verified === true;
          const canEdit = canUserEditMap(hydrated);

          // Do not allow unrelated players to view or play someone else's unverified draft
          if (!isVerified && !canEdit) {
            return null;
          }

          return hydrated;
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `maps/${cleanId}`);
    }
  }

  if (localMatch) return localMatch;
  const cachedExploreMatch = getCachedExploreMaps().find(matchesMapId);
  if (cachedExploreMatch) return cachedExploreMatch;
  const builtIn = DEFAULT_MAPS.find(matchesMapId);
  return builtIn || null;
}

export async function fetchAllExploreMaps(forceRefresh = false): Promise<GameMap[]> {
  const now = Date.now();
  if (!forceRefresh && exploreCacheMaps && now - exploreCacheTime < EXPLORE_CACHE_TTL_MS) {
    // Re-merge local maps so immediate local edits appear even inside cache window
    const merged = new Map<string, GameMap>();
    exploreCacheMaps.forEach((m) => merged.set(m.id, m));
    getLocalMaps().forEach((m) => {
      if (m.localOnly) return;
      const existing = merged.get(m.id);
      if (
        existing &&
        typeof existing.worldRecordTimeMs === 'number' &&
        existing.worldRecordTimeMs > 0 &&
        (!(typeof m.worldRecordTimeMs === 'number' && m.worldRecordTimeMs > 0) ||
          existing.worldRecordTimeMs < m.worldRecordTimeMs)
      ) {
        merged.set(m.id, {
          ...m,
          worldRecordTimeMs: existing.worldRecordTimeMs,
          worldRecordHolderId: existing.worldRecordHolderId,
          worldRecordHolderName: existing.worldRecordHolderName,
          worldRecordSetAt: existing.worldRecordSetAt,
        });
      } else {
        merged.set(m.id, m);
      }
    });
    return Array.from(merged.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  if (!forceRefresh && exploreInFlight) {
    return exploreInFlight;
  }

  const runFetch = async (): Promise<GameMap[]> => {
    const mapMap = new Map<string, GameMap>();
    const myCreatorId = getMyCreatorId();

    // 1. Add default built-in maps
    DEFAULT_MAPS.forEach((m) => mapMap.set(m.id, m));

    // 2. Add cached community maps from prior successful syncs
    getCachedExploreMaps().forEach((m) => {
      if (!m.localOnly) mapMap.set(m.id, m);
    });

    // 3. Add local created maps (never expose local-account localOnly maps)
    getLocalMaps().forEach((m) => {
      if (!m.localOnly) mapMap.set(m.id, m);
    });

    // 4. Query Firestore cloud maps when online
    if (isOnlineNow()) {
      try {
        const colRef = collection(db, 'maps');
        const snap = await getDocs(colRef);
        const cloudMaps: GameMap[] = [];
        const pendingSet = new Set(getPendingPublishMapIds());
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          const hydrated = hydrateFirestoreMap(docSnap.id, data);
          const isVerified = data.verified === true;
          const isMine = data.authorId === myCreatorId;
          const isCollab = Boolean(hydrated.collaboratorIds?.includes(myCreatorId));

          // Do not show other people's unverified drafts
          if (!isVerified && !isMine && !isCollab) {
            return;
          }

          if (!pendingSet.has(docSnap.id)) {
            mapMap.set(docSnap.id, hydrated);
          }
          cloudMaps.push(hydrated);
        });

        lastMapsCloudError = null;
        const sortedCloud = cloudMaps.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        saveCachedExploreMaps(sortedCloud);
      } catch (err) {
        lastMapsCloudError = formatFirestoreReadError(err, 'maps');
        handleFirestoreError(err, OperationType.LIST, 'maps');
      }
    } else {
      lastMapsCloudError = null;
    }

    const sortedAll = Array.from(mapMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    exploreCacheMaps = sortedAll;
    exploreCacheTime = Date.now();
    return sortedAll;
  };

  exploreInFlight = runFetch().finally(() => {
    exploreInFlight = null;
  });

  return exploreInFlight;
}

// Select a random map from all existing maps (built-in, local storage, cloud)
export async function getRandomMap(excludeId?: string): Promise<GameMap> {
  let allMaps: GameMap[] = [];
  try {
    allMaps = await fetchAllExploreMaps();
  } catch {
    allMaps = [...DEFAULT_MAPS, ...getLocalMaps()];
  }

  if (!allMaps || allMaps.length === 0) {
    allMaps = [...DEFAULT_MAPS];
  }

  // If there are multiple maps, avoid picking the exact same one if possible
  const pool =
    allMaps.length > 1 && excludeId
      ? allMaps.filter((m) => m.id !== excludeId)
      : allMaps;

  const chosenPool = pool.length > 0 ? pool : allMaps;
  const randomIndex = Math.floor(Math.random() * chosenPool.length);
  return chosenPool[randomIndex];
}

// Track accurate real plays
export async function incrementMapPlays(mapId: string) {
  let isLocalOnlyTarget = false;
  // Update local storage copy
  try {
    const maps = getLocalMaps();
    const m = maps.find((x) => x.id === mapId);
    if (m) {
      isLocalOnlyTarget = Boolean(m.localOnly);
      m.playCount = (m.playCount || 0) + 1;
      localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(maps));
    }
  } catch {}

  if (isLocalOnlyTarget || isLocalAccountMode()) return;

  // Update Firestore
  try {
    const ref = doc(db, 'maps', mapId);
    await updateDoc(ref, {
      playCount: increment(1),
    });
  } catch {}
}

// Track accurate real clears
export async function incrementMapClears(mapId: string) {
  let isLocalOnlyTarget = false;
  // Update local storage copy
  try {
    const maps = getLocalMaps();
    const m = maps.find((x) => x.id === mapId);
    if (m) {
      isLocalOnlyTarget = Boolean(m.localOnly);
      m.clearCount = (m.clearCount || 0) + 1;
      localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(maps));
    }
  } catch {}

  if (isLocalOnlyTarget || isLocalAccountMode()) return;

  // Update Firestore
  try {
    const ref = doc(db, 'maps', mapId);
    await updateDoc(ref, {
      clearCount: increment(1),
    });
  } catch {}
}

export function hasLikedMap(mapId: string): boolean {
  try {
    const liked = JSON.parse(localStorage.getItem(LIKED_MAPS_KEY) || '[]');
    return liked.includes(mapId);
  } catch {
    return false;
  }
}

export async function likeMap(mapId: string): Promise<boolean> {
  if (hasLikedMap(mapId)) return false;
  try {
    const liked = JSON.parse(localStorage.getItem(LIKED_MAPS_KEY) || '[]');
    liked.push(mapId);
    localStorage.setItem(LIKED_MAPS_KEY, JSON.stringify(liked));

    // Update local cache
    let isLocalOnlyTarget = false;
    const maps = getLocalMaps();
    const m = maps.find((x) => x.id === mapId);
    if (m) {
      isLocalOnlyTarget = Boolean(m.localOnly);
      m.likesCount = (m.likesCount || 0) + 1;
      localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(maps));
    }

    if (isLocalOnlyTarget || isLocalAccountMode()) return true;

    // Update Firestore
    const ref = doc(db, 'maps', mapId);
    await updateDoc(ref, {
      likesCount: increment(1),
    });
    return true;
  } catch {
    return true;
  }
}

// Permanently delete a map from Firestore and local cache
export async function deleteMapFromEverywhere(mapId: string): Promise<boolean> {
  let isLocalOnlyTarget = isLocalAccountMode();
  // 1. Remove from local cache
  try {
    const maps = getLocalMaps();
    const existing = maps.find((m) => m.id === mapId);
    if (existing?.localOnly) isLocalOnlyTarget = true;
    const updated = maps.filter((m) => m.id !== mapId);
    localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(updated));

    const raw = localStorage.getItem('cag_owned_map_ids');
    if (raw) {
      const ids: string[] = JSON.parse(raw).filter((x: string) => x !== mapId);
      localStorage.setItem('cag_owned_map_ids', JSON.stringify(ids));
    }
    removePendingPublishMapId(mapId);
  } catch {}

  if (isLocalOnlyTarget) {
    window.dispatchEvent(new CustomEvent('cag_maps_updated'));
    return true;
  }

  // 2. Remove from Firestore cloud
  try {
    const ref = doc(db, 'maps', mapId);
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `maps/${mapId}`);
  }

  // 3. Remove mapId from user's ownedMapIds array in Firestore accounts
  try {
    const pid = getMyCreatorId();
    const uname = getCurrentUsername();
    const userDocId = uname.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'player';

    await updateDoc(doc(db, 'accounts', userDocId), {
      ownedMapIds: arrayRemove(mapId),
    }).catch(() => {});

    if (pid !== userDocId) {
      await updateDoc(doc(db, 'accounts', pid), {
        ownedMapIds: arrayRemove(mapId),
      }).catch(() => {});
    }
  } catch {}

  // 4. Remove live in-memory collab room and cloud collab draft if active
  try {
    await deleteDoc(doc(db, 'map_collab', mapId)).catch(() => {});
    const { deleteCollabRoomSnapshot } = await import('./mapCollabService');
    await deleteCollabRoomSnapshot(mapId);
  } catch {}

  window.dispatchEvent(new CustomEvent('cag_maps_updated'));
  return true;
}

export function isMapOwnedByMe(map: GameMap): boolean {
  const myCreatorId = getMyCreatorId();
  if (map.collaboratorIds?.includes(myCreatorId)) return true;
  if (map.collaborators?.some((c) => c.id === myCreatorId)) return true;
  if (map.authorId && map.authorId !== 'unknown' && map.authorId !== 'imported') {
    return map.authorId === myCreatorId;
  }
  try {
    const raw = localStorage.getItem('cag_owned_map_ids');
    const ownedIds: string[] = raw ? JSON.parse(raw) : [];
    return ownedIds.includes(map.id);
  } catch {
    return false;
  }
}

// Export Map as .cag file (only allowed for your own maps)
export function exportMapToCagFile(map: GameMap): boolean {
  if (!isMapOwnedByMe(map)) {
    return false;
  }
  const exportData = {
    cagFormatVersion: '1.0',
    app: 'CubioWorkshop',
    timestamp: new Date().toISOString(),
    map: {
      id: map.id,
      title: map.title,
      description: map.description,
      authorName: map.authorName,
      ...(map.collaborators && map.collaborators.length > 0 ? { collaborators: map.collaborators } : {}),
      ...(map.disableBottomDeathLine ? { disableBottomDeathLine: true } : {}),
      difficulty: map.difficulty,
      theme: map.theme,
      gameMode: map.gameMode || 'classic',
      ...(map.timeLimitSec ? { timeLimitSec: Number(map.timeLimitSec) } : {}),
      ...(map.customTheme ? { customTheme: map.customTheme } : {}),
      ...(map.themeZones && map.themeZones.length > 0 ? { themeZones: map.themeZones } : {}),
      ...(map.remixedFrom ? { remixedFrom: map.remixedFrom } : {}),
      ...(map.remixRootId ? { remixRootId: map.remixRootId } : {}),
      verified: map.verified,
      verifiedTimeMs: map.verifiedTimeMs,
      ...(map.worldRecordTimeMs && map.worldRecordTimeMs > 0
        ? {
            worldRecordTimeMs: map.worldRecordTimeMs,
            worldRecordHolderId: map.worldRecordHolderId,
            worldRecordHolderName: map.worldRecordHolderName,
            worldRecordSetAt: map.worldRecordSetAt,
          }
        : {}),
      elements: map.elements,
      ...(map.music && map.music.source !== 'none' ? { music: map.music } : {}),
      isAiGenerated: Boolean(map.isAiGenerated),
      aiPrompt: map.aiPrompt,
    },
  };

  const jsonString = JSON.stringify(exportData, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const sanitizedTitle = map.title.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase() || 'level';
  a.href = url;
  a.download = `${sanitizedTitle}.cag`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

// Import Map from .cag file
export async function importMapFromCagFile(file: File): Promise<GameMap> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const parsed = JSON.parse(text);
        const mapData = parsed.map || parsed;

        if (!mapData.title || !Array.isArray(mapData.elements)) {
          throw new Error('Invalid .cag file format: missing title or elements array.');
        }

        const map: GameMap = {
          id: mapData.id || generateMapId(),
          title: mapData.title,
          description: mapData.description || '',
          authorName: mapData.authorName || 'Imported Author',
          authorId: mapData.authorId || 'imported',
          ...(Array.isArray(mapData.collaborators) && mapData.collaborators.length > 0
            ? { collaborators: mapData.collaborators }
            : {}),
          ...(mapData.disableBottomDeathLine ? { disableBottomDeathLine: true } : {}),
          elements: mapData.elements,
          ...(mapData.music ? { music: mapData.music } : {}),
          verified: Boolean(mapData.verified),
          verifiedTimeMs: mapData.verifiedTimeMs,
          ...(Number(mapData.worldRecordTimeMs || 0) > 0
            ? {
                worldRecordTimeMs: Number(mapData.worldRecordTimeMs),
                worldRecordHolderId: mapData.worldRecordHolderId,
                worldRecordHolderName: mapData.worldRecordHolderName,
                worldRecordSetAt: mapData.worldRecordSetAt,
              }
            : {}),
          playCount: 0,
          clearCount: 0,
          likesCount: 0,
          difficulty: mapData.difficulty || 'Normal',
          theme: mapData.theme || 'Grassland',
          gameMode: mapData.gameMode || 'classic',
          ...(mapData.timeLimitSec ? { timeLimitSec: Number(mapData.timeLimitSec) } : {}),
          ...(mapData.customTheme ? { customTheme: mapData.customTheme } : {}),
          ...(Array.isArray(mapData.themeZones) && mapData.themeZones.length > 0 ? { themeZones: mapData.themeZones } : {}),
          ...(mapData.remixedFrom ? { remixedFrom: mapData.remixedFrom } : {}),
          ...(mapData.remixRootId ? { remixRootId: String(mapData.remixRootId) } : {}),
          createdAt: new Date().toISOString(),
          isAiGenerated: Boolean(mapData.isAiGenerated),
          ...(mapData.aiPrompt ? { aiPrompt: mapData.aiPrompt } : {}),
        };

        resolve(map);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to parse .cag file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

// Fetch all maps belonging to a specific username / authorId (including shared collab maps)
export async function fetchUserMaps(username: string, authorId?: string): Promise<GameMap[]> {
  const mapMap = new Map<string, GameMap>();
  const normalizedUser = (username || '').trim().toLowerCase();
  const effectiveAuthorId = authorId || getMyCreatorId();

  if (effectiveAuthorId.startsWith('loc_') || (isLocalAccountMode() && effectiveAuthorId === getMyCreatorId())) {
    getLocalMaps().forEach((m) => {
      if (m.authorId === effectiveAuthorId) {
        mapMap.set(m.id, m);
      }
    });
    return Array.from(mapMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  const matchesUserOrCollab = (m: GameMap): boolean => {
    if (m.localOnly && m.authorId !== getMyCreatorId()) return false;
    const mUser = (m.authorName || '').trim().toLowerCase();
    if (mUser === normalizedUser || (effectiveAuthorId && m.authorId === effectiveAuthorId)) {
      return true;
    }
    if (effectiveAuthorId && Array.isArray(m.collaboratorIds) && m.collaboratorIds.includes(effectiveAuthorId)) {
      return true;
    }
    if (
      normalizedUser &&
      Array.isArray(m.collaborators) &&
      m.collaborators.some((c) => (c.name || '').trim().toLowerCase() === normalizedUser)
    ) {
      return true;
    }
    return false;
  };

  const pendingSet = new Set(getPendingPublishMapIds());

  // 1. Check local maps first
  getLocalMaps().forEach((m) => {
    if (matchesUserOrCollab(m)) {
      mapMap.set(m.id, m);
    }
  });

  if (isOnlineNow()) {
    // 2. Reuse fresh Explore cache if available, otherwise query this creator's maps + shared collab maps
    const hydrateSnapshot = (docSnap: any) => {
      if (pendingSet.has(docSnap.id)) return;
      const mapItem = hydrateFirestoreMap(docSnap.id, docSnap.data(), username || 'Creator');
      mapMap.set(docSnap.id, mapItem);
    };

    if (exploreCacheMaps && Date.now() - exploreCacheTime < EXPLORE_CACHE_TTL_MS) {
      exploreCacheMaps.forEach((m) => {
        if (matchesUserOrCollab(m) && !pendingSet.has(m.id)) {
          mapMap.set(m.id, m);
        }
      });
    } else {
      try {
        const queries = [];
        if (effectiveAuthorId) {
          queries.push(getDocs(query(collection(db, 'maps'), where('authorId', '==', effectiveAuthorId))));
          queries.push(
            getDocs(query(collection(db, 'maps'), where('collaboratorIds', 'array-contains', effectiveAuthorId)))
          );
        }
        if (username && username.trim()) {
          queries.push(getDocs(query(collection(db, 'maps'), where('authorName', '==', username.trim()))));
        }
        const snaps = await Promise.all(queries);
        snaps.forEach((snap) => {
          snap.forEach((docSnap) => hydrateSnapshot(docSnap));
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'maps');
      }
    }

    // 3. Check live Wi-Fi / Online collaborative rooms & Cloud Firestore collaborative drafts
    try {
      const collabMod = await import('./mapCollabService');
      const targetName = username || getCurrentUsername();
      const [liveSharedMaps, cloudCollabMaps] = await Promise.all([
        collabMod.fetchSharedCollabMaps(targetName, effectiveAuthorId).catch(() => []),
        collabMod.fetchMyCollabDraftsFromCloud(targetName, effectiveAuthorId).catch(() => []),
      ]);

      for (const sm of [...cloudCollabMaps, ...liveSharedMaps]) {
        if (sm && sm.id && !pendingSet.has(sm.id)) {
          const existing = mapMap.get(sm.id);
          mapMap.set(
            sm.id,
            existing
              ? {
                  ...existing,
                  ...sm,
                  verified: Boolean(existing.verified || sm.verified),
                  playCount: Math.max(existing.playCount || 0, sm.playCount || 0),
                  clearCount: Math.max(existing.clearCount || 0, sm.clearCount || 0),
                  likesCount: Math.max(existing.likesCount || 0, sm.likesCount || 0),
                  ...(existing.worldRecordTimeMs
                    ? {
                        worldRecordTimeMs: existing.worldRecordTimeMs,
                        worldRecordHolderId: existing.worldRecordHolderId,
                        worldRecordHolderName: existing.worldRecordHolderName,
                        worldRecordSetAt: existing.worldRecordSetAt,
                      }
                    : {}),
                  isSharedCollab: true,
                }
              : { ...sm, isSharedCollab: true }
          );
        }
      }
    } catch {}
  }

  const result = Array.from(mapMap.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  // Sync downloaded cloud user maps back to localStorage so they are always playable & editable offline
  if (isOnlineNow()) {
    try {
      const existingLocal = getLocalMaps();
      const localMapById = new Map<string, GameMap>();
      existingLocal.forEach((m) => localMapById.set(m.id, m));
      let changed = false;
      result.forEach((m) => {
        if (pendingSet.has(m.id)) return;
        const prev = localMapById.get(m.id);
        if (!prev || JSON.stringify(prev) !== JSON.stringify(m)) {
          localMapById.set(m.id, m);
          changed = true;
        }
      });
      if (changed) {
        localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(Array.from(localMapById.values())));
      }
    } catch {}
  }

  return result;
}

// Migrate and sync all authored maps, world records, pet world records, and collaborators to a new username
export async function updateAllMapsAuthor(
  oldUsername: string,
  newUsername: string,
  authorId?: string
): Promise<number> {
  let updatedCount = 0;
  const normalizedOld = (oldUsername || '').trim().toLowerCase();
  const effectiveAuthorId = (authorId || getMyCreatorId() || '').trim();

  const matchesHolderOrAuthor = (idVal?: string, nameVal?: string): boolean => {
    if (effectiveAuthorId && idVal && idVal.trim() === effectiveAuthorId) return true;
    if (normalizedOld && (nameVal || '').trim().toLowerCase() === normalizedOld) return true;
    return false;
  };

  const applyMapRename = (m: GameMap): { changed: boolean; isAuthor: boolean; next: GameMap } => {
    let changed = false;
    let isAuthor = false;
    const next: GameMap = { ...m };

    if (matchesHolderOrAuthor(m.authorId, m.authorName)) {
      isAuthor = true;
      if (next.authorName !== newUsername || (effectiveAuthorId && next.authorId !== effectiveAuthorId)) {
        next.authorName = newUsername;
        if (effectiveAuthorId) next.authorId = effectiveAuthorId;
        changed = true;
      }
    }
    if (matchesHolderOrAuthor(m.worldRecordHolderId, m.worldRecordHolderName)) {
      if (
        next.worldRecordHolderName !== newUsername ||
        (effectiveAuthorId && next.worldRecordHolderId !== effectiveAuthorId)
      ) {
        next.worldRecordHolderName = newUsername;
        if (effectiveAuthorId) next.worldRecordHolderId = effectiveAuthorId;
        changed = true;
      }
    }
    if (matchesHolderOrAuthor(m.petWorldRecordHolderId, m.petWorldRecordHolderName)) {
      if (
        next.petWorldRecordHolderName !== newUsername ||
        (effectiveAuthorId && next.petWorldRecordHolderId !== effectiveAuthorId)
      ) {
        next.petWorldRecordHolderName = newUsername;
        if (effectiveAuthorId) next.petWorldRecordHolderId = effectiveAuthorId;
        changed = true;
      }
    }
    if (Array.isArray(m.collaborators) && m.collaborators.length > 0) {
      let collabChanged = false;
      const nextCollabs = m.collaborators.map((c) => {
        if (matchesHolderOrAuthor(c?.id, c?.name)) {
          collabChanged = true;
          return {
            ...c,
            ...(effectiveAuthorId ? { id: effectiveAuthorId } : {}),
            name: newUsername,
            ...(c.avatar ? { avatar: { ...c.avatar, name: newUsername } } : {}),
          };
        }
        return c;
      });
      if (collabChanged) {
        next.collaborators = nextCollabs;
        changed = true;
      }
    }

    return { changed, isAuthor, next };
  };

  // 1. Update local storage maps & cached explore maps
  try {
    const local = getLocalMaps();
    let localChanged = false;
    const nextLocal = local.map((m) => {
      const res = applyMapRename(m);
      if (res.isAuthor) updatedCount += 1;
      if (res.changed) localChanged = true;
      return res.next;
    });
    if (localChanged) {
      localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(nextLocal));
    }
  } catch {}

  try {
    const cached = getCachedExploreMaps();
    if (cached.length > 0) {
      let cachedChanged = false;
      const nextCached = cached.map((m) => {
        const res = applyMapRename(m);
        if (res.changed) cachedChanged = true;
        return res.next;
      });
      if (cachedChanged) {
        saveCachedExploreMaps(nextCached);
      }
    }
    if (exploreCacheMaps) {
      exploreCacheMaps = exploreCacheMaps.map((m) => applyMapRename(m).next);
    }
  } catch {}

  // 2. Update Firestore documents (author, standard WR, pet WR, collaborators)
  try {
    const colRef = collection(db, 'maps');
    const snap = await getDocs(colRef);
    const updatePromises: Promise<any>[] = [];

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const authorMatch = matchesHolderOrAuthor(data.authorId, data.authorName);
      const wrHolderMatch = matchesHolderOrAuthor(data.worldRecordHolderId, data.worldRecordHolderName);
      const petWrHolderMatch = matchesHolderOrAuthor(
        data.petWorldRecordHolderId,
        data.petWorldRecordHolderName
      );

      let nextCollaboratorsJson: string | undefined;
      if (typeof data.collaboratorsJson === 'string' && data.collaboratorsJson.trim()) {
        const parsedCollabs = parseCollaboratorsJson(data.collaboratorsJson);
        if (parsedCollabs && parsedCollabs.length > 0) {
          let collabChanged = false;
          const updatedCollabs = parsedCollabs.map((c) => {
            if (matchesHolderOrAuthor(c?.id, c?.name)) {
              collabChanged = true;
              return {
                ...c,
                ...(effectiveAuthorId ? { id: effectiveAuthorId } : {}),
                name: newUsername,
                ...(c.avatar ? { avatar: { ...c.avatar, name: newUsername } } : {}),
              };
            }
            return c;
          });
          if (collabChanged) {
            nextCollaboratorsJson = JSON.stringify(updatedCollabs).slice(0, 16000);
          }
        }
      }

      if (authorMatch || wrHolderMatch || petWrHolderMatch || nextCollaboratorsJson !== undefined) {
        const ref = doc(db, 'maps', docSnap.id);
        const patch: Record<string, any> = {};
        if (authorMatch) {
          patch.authorName = newUsername;
          if (effectiveAuthorId || data.authorId) {
            patch.authorId = effectiveAuthorId || data.authorId;
          }
        }
        if (wrHolderMatch) {
          patch.worldRecordHolderName = newUsername;
          if (effectiveAuthorId) patch.worldRecordHolderId = effectiveAuthorId;
        }
        if (petWrHolderMatch) {
          patch.petWorldRecordHolderName = newUsername;
          if (effectiveAuthorId) patch.petWorldRecordHolderId = effectiveAuthorId;
        }
        if (nextCollaboratorsJson !== undefined) {
          patch.collaboratorsJson = nextCollaboratorsJson;
        }
        updatePromises.push(updateDoc(ref, patch).catch(() => {}));
      }
    });

    await Promise.all(updatePromises);
    if (updatePromises.length > updatedCount) {
      updatedCount = updatePromises.length;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'maps');
  }

  window.dispatchEvent(new CustomEvent('cag_maps_updated'));
  return updatedCount;
}

export async function reattributeMapsAndClearWorldRecordsForDeletedAccount(
  oldUsername: string,
  profileId: string,
  includeCloud = true
): Promise<number> {
  const DELETED_NAME = '{Deleted Account}';
  let updatedCount = 0;
  const normalizedOld = (oldUsername || '').trim().toLowerCase();
  const effectiveProfileId = (profileId || '').trim();

  const matchesUser = (idVal?: string, nameVal?: string): boolean => {
    if (effectiveProfileId && idVal && idVal.trim() === effectiveProfileId) return true;
    if (normalizedOld && (nameVal || '').trim().toLowerCase() === normalizedOld) return true;
    return false;
  };

  const applyDeletedScrub = (m: GameMap): { changed: boolean; next: GameMap } => {
    let changed = false;
    const next: GameMap = { ...m };

    if (matchesUser(m.authorId, m.authorName)) {
      if (next.authorName !== DELETED_NAME) {
        next.authorName = DELETED_NAME;
        changed = true;
      }
    }

    if (matchesUser(m.worldRecordHolderId, m.worldRecordHolderName)) {
      delete next.worldRecordTimeMs;
      delete next.worldRecordHolderId;
      delete next.worldRecordHolderName;
      delete next.worldRecordSetAt;
      changed = true;
    }

    if (matchesUser(m.petWorldRecordHolderId, m.petWorldRecordHolderName)) {
      delete next.petWorldRecordTimeMs;
      delete next.petWorldRecordHolderId;
      delete next.petWorldRecordHolderName;
      delete next.petWorldRecordPetsLabel;
      delete next.petWorldRecordSetAt;
      changed = true;
    }

    if (Array.isArray(m.collaborators) && m.collaborators.length > 0) {
      let collabChanged = false;
      const nextCollabs = m.collaborators.map((c) => {
        if (matchesUser(c?.id, c?.name)) {
          collabChanged = true;
          return {
            ...c,
            name: DELETED_NAME,
            ...(c.avatar ? { avatar: { ...c.avatar, name: DELETED_NAME, customHatImg: undefined, customSkinImg: undefined } } : {}),
          };
        }
        return c;
      });
      if (collabChanged) {
        next.collaborators = nextCollabs;
        changed = true;
      }
    }

    return { changed, next };
  };

  // 1. Update local storage maps & cached explore maps
  try {
    const local = getLocalMaps();
    let localChanged = false;
    const nextLocal = local.map((m) => {
      const res = applyDeletedScrub(m);
      if (res.changed) {
        localChanged = true;
        updatedCount += 1;
      }
      return res.next;
    });
    if (localChanged) {
      localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(nextLocal));
    }
  } catch {}

  try {
    const cached = getCachedExploreMaps();
    if (cached.length > 0) {
      let cachedChanged = false;
      const nextCached = cached.map((m) => {
        const res = applyDeletedScrub(m);
        if (res.changed) cachedChanged = true;
        return res.next;
      });
      if (cachedChanged) {
        saveCachedExploreMaps(nextCached);
      }
    }
    if (exploreCacheMaps) {
      exploreCacheMaps = exploreCacheMaps.map((m) => applyDeletedScrub(m).next);
    }
  } catch {}

  // 2. Update Firestore documents: keep maps under {Deleted Account}, DELETE all WRs
  if (includeCloud) {
    try {
      const snap = await getDocs(collection(db, 'maps'));
      const updatePromises: Promise<unknown>[] = [];

      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const authorMatch = matchesUser(data.authorId, data.authorName);
        const wrHolderMatch = matchesUser(data.worldRecordHolderId, data.worldRecordHolderName);
        const petWrHolderMatch = matchesUser(
          data.petWorldRecordHolderId,
          data.petWorldRecordHolderName
        );

        let nextCollaboratorsJson: string | undefined;
        if (typeof data.collaboratorsJson === 'string' && data.collaboratorsJson.trim()) {
          const parsedCollabs = parseCollaboratorsJson(data.collaboratorsJson);
          if (parsedCollabs && parsedCollabs.length > 0) {
            let collabChanged = false;
            const updatedCollabs = parsedCollabs.map((c) => {
              if (matchesUser(c?.id, c?.name)) {
                collabChanged = true;
                return {
                  ...c,
                  name: DELETED_NAME,
                  ...(c.avatar ? { avatar: { ...c.avatar, name: DELETED_NAME } } : {}),
                };
              }
              return c;
            });
            if (collabChanged) {
              nextCollaboratorsJson = JSON.stringify(updatedCollabs).slice(0, 16000);
            }
          }
        }

        if (authorMatch || wrHolderMatch || petWrHolderMatch || nextCollaboratorsJson !== undefined) {
          const patch: Record<string, any> = {};
          if (authorMatch) {
            patch.authorName = DELETED_NAME;
          }
          if (wrHolderMatch) {
            patch.worldRecordTimeMs = deleteField();
            patch.worldRecordHolderId = deleteField();
            patch.worldRecordHolderName = deleteField();
            patch.worldRecordSetAt = deleteField();
          }
          if (petWrHolderMatch) {
            patch.petWorldRecordTimeMs = deleteField();
            patch.petWorldRecordHolderId = deleteField();
            patch.petWorldRecordHolderName = deleteField();
            patch.petWorldRecordPetsLabel = deleteField();
            patch.petWorldRecordSetAt = deleteField();
          }
          if (nextCollaboratorsJson !== undefined) {
            patch.collaboratorsJson = nextCollaboratorsJson;
          }
          updatePromises.push(updateDoc(doc(db, 'maps', docSnap.id), patch).catch(() => {}));
        }
      });

      await Promise.allSettled(updatePromises);
      if (updatePromises.length > updatedCount) {
        updatedCount = updatePromises.length;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'maps');
    }
  }

  invalidateMapsCloudCache();
  window.dispatchEvent(new CustomEvent('cag_maps_updated'));
  return updatedCount;
}

function updateCachedMapWorldRecord(
  mapId: string,
  wr: {
    worldRecordTimeMs?: number;
    worldRecordHolderId?: string;
    worldRecordHolderName?: string;
    worldRecordSetAt?: string;
    petWorldRecordTimeMs?: number;
    petWorldRecordHolderId?: string;
    petWorldRecordHolderName?: string;
    petWorldRecordPetsLabel?: string;
    petWorldRecordSetAt?: string;
  }
) {
  if (
    (!wr.worldRecordTimeMs || wr.worldRecordTimeMs <= 0) &&
    (!wr.petWorldRecordTimeMs || wr.petWorldRecordTimeMs <= 0)
  ) {
    return;
  }

  try {
    const localMaps = getLocalMaps();
    let changed = false;
    const updatedLocal = localMaps.map((m) => {
      if (m.id !== mapId) return m;
      changed = true;
      return { ...m, ...wr };
    });
    if (changed) {
      localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(updatedLocal));
    }
  } catch {}

  try {
    const cached = getCachedExploreMaps();
    if (cached.length > 0) {
      const updatedCached = cached.map((m) => (m.id === mapId ? { ...m, ...wr } : m));
      saveCachedExploreMaps(updatedCached);
    }
  } catch {}

  if (exploreCacheMaps) {
    exploreCacheMaps = exploreCacheMaps.map((m) => (m.id === mapId ? { ...m, ...wr } : m));
  }

  window.dispatchEvent(new CustomEvent('cag_maps_updated'));
}

// Atomically attempt to claim or beat a map's World Record in Firestore
export async function attemptClaimWorldRecord(
  map: GameMap,
  clearTimeMs: number,
  holderIdOverride?: string,
  holderNameOverride?: string
): Promise<WorldRecordClaimResult> {
  const holderId = holderIdOverride || getMyCreatorId();
  if (isLocalAccountMode() || holderId.startsWith('loc_') || map.localOnly) {
    const existingTime = Number(map.worldRecordTimeMs || 0);
    return {
      wonWorldRecord: false,
      isFirstRecord: false,
      newRecordTimeMs: existingTime,
      previousRecordTimeMs: existingTime > 0 ? existingTime : undefined,
      previousHolderName: map.worldRecordHolderName || undefined,
      holderId: map.worldRecordHolderId || '',
      holderName: map.worldRecordHolderName || 'Player',
    };
  }
  const safeClearMs = Math.max(10, Math.round(clearTimeMs));
  const holderName = (holderNameOverride || getCurrentUsername() || 'Player').trim().slice(0, 32) || 'Player';
  const nowIso = new Date().toISOString();

  const localFallbackTime = Number(map.worldRecordTimeMs || 0);
  const mapRef = doc(db, 'maps', map.id);

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(mapRef);
      if (snap.exists()) {
        const data = snap.data();
        const existingMs = Number(data.worldRecordTimeMs || 0);
        const existingHolderId = String(data.worldRecordHolderId || '');
        const existingHolderName = String(data.worldRecordHolderName || '');
        const existingSetAt = String(data.worldRecordSetAt || '');

        if (existingMs <= 0 || safeClearMs < existingMs) {
          tx.update(mapRef, {
            worldRecordTimeMs: safeClearMs,
            worldRecordHolderId: holderId,
            worldRecordHolderName: holderName,
            worldRecordSetAt: nowIso,
          });
          return {
            wonWorldRecord: true,
            isFirstRecord: existingMs <= 0,
            newRecordTimeMs: safeClearMs,
            previousRecordTimeMs: existingMs > 0 ? existingMs : undefined,
            previousHolderName: existingHolderName || undefined,
            holderId,
            holderName,
            setAt: nowIso,
          };
        }

        return {
          wonWorldRecord: false,
          isFirstRecord: false,
          newRecordTimeMs: existingMs,
          previousRecordTimeMs: existingMs,
          previousHolderName: existingHolderName || 'Player',
          holderId: existingHolderId,
          holderName: existingHolderName || 'Player',
          setAt: existingSetAt,
        };
      }

      // Built-in default maps or verified maps not yet stored as a doc in /maps
      if (localFallbackTime <= 0 || safeClearMs < localFallbackTime) {
        tx.set(
          mapRef,
          {
            title: (map.title || 'Untitled Map').slice(0, 60),
            description: (map.description || '').slice(0, 240),
            authorName: (map.authorName || 'Creator').slice(0, 32),
            authorId: map.authorId || 'system',
            elementsJson: JSON.stringify(map.elements || []),
            verified: Boolean(map.verified),
            verifiedTimeMs: map.verifiedTimeMs || 0,
            worldRecordTimeMs: safeClearMs,
            worldRecordHolderId: holderId,
            worldRecordHolderName: holderName,
            worldRecordSetAt: nowIso,
            playCount: map.playCount || 1,
            clearCount: (map.clearCount || 0) + 1,
            likesCount: map.likesCount || 0,
            difficulty: map.difficulty || 'Normal',
            theme: map.theme || 'Grassland',
            gameMode: map.gameMode || 'classic',
            ...(map.timeLimitSec ? { timeLimitSec: Number(map.timeLimitSec) } : {}),
            customThemeJson: map.customTheme ? JSON.stringify(map.customTheme).slice(0, 4000) : '',
            themeZonesJson:
              map.themeZones && map.themeZones.length > 0
                ? JSON.stringify(map.themeZones).slice(0, 12000)
                : '',
            musicJson: serializeMusicJson(map.music),
            remixedFromJson: map.remixedFrom ? JSON.stringify(map.remixedFrom).slice(0, 1000) : '',
            remixRootId: (map.remixRootId || '').slice(0, 64),
            createdAt: map.createdAt || nowIso,
            isAiGenerated: Boolean(map.isAiGenerated),
            ...(map.aiPrompt ? { aiPrompt: map.aiPrompt.slice(0, 500) } : {}),
          },
          { merge: true }
        );
        return {
          wonWorldRecord: true,
          isFirstRecord: localFallbackTime <= 0,
          newRecordTimeMs: safeClearMs,
          previousRecordTimeMs: localFallbackTime > 0 ? localFallbackTime : undefined,
          previousHolderName: map.worldRecordHolderName || undefined,
          holderId,
          holderName,
          setAt: nowIso,
        };
      }

      return {
        wonWorldRecord: false,
        isFirstRecord: false,
        newRecordTimeMs: localFallbackTime,
        previousRecordTimeMs: localFallbackTime,
        previousHolderName: map.worldRecordHolderName || 'Player',
        holderId: map.worldRecordHolderId || '',
        holderName: map.worldRecordHolderName || 'Player',
        setAt: map.worldRecordSetAt || '',
      };
    });

    updateCachedMapWorldRecord(map.id, {
      worldRecordTimeMs: result.newRecordTimeMs,
      worldRecordHolderId: result.holderId,
      worldRecordHolderName: result.holderName,
      worldRecordSetAt: result.setAt,
    });

    const { setAt: _omitSetAt, ...cleanResult } = result;
    return cleanResult;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `maps/${map.id}`);
    // Offline fallback against known map record
    if (localFallbackTime <= 0 || safeClearMs < localFallbackTime) {
      updateCachedMapWorldRecord(map.id, {
        worldRecordTimeMs: safeClearMs,
        worldRecordHolderId: holderId,
        worldRecordHolderName: holderName,
        worldRecordSetAt: nowIso,
      });
      return {
        wonWorldRecord: true,
        isFirstRecord: localFallbackTime <= 0,
        newRecordTimeMs: safeClearMs,
        previousRecordTimeMs: localFallbackTime > 0 ? localFallbackTime : undefined,
        previousHolderName: map.worldRecordHolderName || undefined,
        holderId,
        holderName,
      };
    }
    return {
      wonWorldRecord: false,
      isFirstRecord: false,
      newRecordTimeMs: localFallbackTime,
      previousRecordTimeMs: localFallbackTime,
      previousHolderName: map.worldRecordHolderName || 'Player',
      holderId: map.worldRecordHolderId || '',
      holderName: map.worldRecordHolderName || 'Player',
    };
  }
}

// Atomically attempt to claim or beat a map's Pet World Record in Firestore
export async function attemptClaimPetWorldRecord(
  map: GameMap,
  clearTimeMs: number,
  petNamesLabel: string,
  holderIdOverride?: string,
  holderNameOverride?: string
): Promise<WorldRecordClaimResult> {
  const holderId = holderIdOverride || getMyCreatorId();
  const cleanPetsLabel = (petNamesLabel || 'Equipped Pet').trim().slice(0, 80) || 'Equipped Pet';
  if (isLocalAccountMode() || holderId.startsWith('loc_') || map.localOnly) {
    const existingTime = Number(map.petWorldRecordTimeMs || 0);
    return {
      wonWorldRecord: false,
      isFirstRecord: false,
      newRecordTimeMs: existingTime,
      previousRecordTimeMs: existingTime > 0 ? existingTime : undefined,
      previousHolderName: map.petWorldRecordHolderName || undefined,
      holderId: map.petWorldRecordHolderId || '',
      holderName: map.petWorldRecordHolderName || 'Player',
      isPetWorldRecord: true,
      petNamesLabel: map.petWorldRecordPetsLabel || cleanPetsLabel,
    };
  }
  const safeClearMs = Math.max(10, Math.round(clearTimeMs));
  const holderName =
    (holderNameOverride || getCurrentUsername() || 'Player').trim().slice(0, 32) || 'Player';
  const nowIso = new Date().toISOString();

  const localFallbackTime = Number(map.petWorldRecordTimeMs || 0);
  const mapRef = doc(db, 'maps', map.id);

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(mapRef);
      if (snap.exists()) {
        const data = snap.data();
        const existingMs = Number(data.petWorldRecordTimeMs || 0);
        const existingHolderId = String(data.petWorldRecordHolderId || '');
        const existingHolderName = String(data.petWorldRecordHolderName || '');
        const existingPetsLabel = String(data.petWorldRecordPetsLabel || '');
        const existingSetAt = String(data.petWorldRecordSetAt || '');

        if (existingMs <= 0 || safeClearMs < existingMs) {
          tx.update(mapRef, {
            petWorldRecordTimeMs: safeClearMs,
            petWorldRecordHolderId: holderId,
            petWorldRecordHolderName: holderName,
            petWorldRecordPetsLabel: cleanPetsLabel,
            petWorldRecordSetAt: nowIso,
          });
          return {
            wonWorldRecord: true,
            isFirstRecord: existingMs <= 0,
            newRecordTimeMs: safeClearMs,
            previousRecordTimeMs: existingMs > 0 ? existingMs : undefined,
            previousHolderName: existingHolderName || undefined,
            holderId,
            holderName,
            isPetWorldRecord: true,
            petNamesLabel: cleanPetsLabel,
            setAt: nowIso,
          };
        }

        return {
          wonWorldRecord: false,
          isFirstRecord: false,
          newRecordTimeMs: existingMs,
          previousRecordTimeMs: existingMs,
          previousHolderName: existingHolderName || 'Player',
          holderId: existingHolderId,
          holderName: existingHolderName || 'Player',
          isPetWorldRecord: true,
          petNamesLabel: existingPetsLabel || cleanPetsLabel,
          setAt: existingSetAt,
        };
      }

      if (localFallbackTime <= 0 || safeClearMs < localFallbackTime) {
        tx.set(
          mapRef,
          {
            title: (map.title || 'Untitled Map').slice(0, 60),
            description: (map.description || '').slice(0, 240),
            authorName: (map.authorName || 'Creator').slice(0, 32),
            authorId: map.authorId || 'system',
            elementsJson: JSON.stringify(map.elements || []),
            verified: Boolean(map.verified),
            verifiedTimeMs: map.verifiedTimeMs || 0,
            petWorldRecordTimeMs: safeClearMs,
            petWorldRecordHolderId: holderId,
            petWorldRecordHolderName: holderName,
            petWorldRecordPetsLabel: cleanPetsLabel,
            petWorldRecordSetAt: nowIso,
            playCount: map.playCount || 1,
            clearCount: (map.clearCount || 0) + 1,
            likesCount: map.likesCount || 0,
            difficulty: map.difficulty || 'Normal',
            theme: map.theme || 'Grassland',
            gameMode: map.gameMode || 'classic',
            ...(map.timeLimitSec ? { timeLimitSec: Number(map.timeLimitSec) } : {}),
            customThemeJson: map.customTheme ? JSON.stringify(map.customTheme).slice(0, 4000) : '',
            themeZonesJson:
              map.themeZones && map.themeZones.length > 0
                ? JSON.stringify(map.themeZones).slice(0, 12000)
                : '',
            musicJson: serializeMusicJson(map.music),
            remixedFromJson: map.remixedFrom ? JSON.stringify(map.remixedFrom).slice(0, 1000) : '',
            remixRootId: (map.remixRootId || '').slice(0, 64),
            createdAt: map.createdAt || nowIso,
            isAiGenerated: Boolean(map.isAiGenerated),
            ...(map.aiPrompt ? { aiPrompt: map.aiPrompt.slice(0, 500) } : {}),
          },
          { merge: true }
        );
        return {
          wonWorldRecord: true,
          isFirstRecord: localFallbackTime <= 0,
          newRecordTimeMs: safeClearMs,
          previousRecordTimeMs: localFallbackTime > 0 ? localFallbackTime : undefined,
          previousHolderName: map.petWorldRecordHolderName || undefined,
          holderId,
          holderName,
          isPetWorldRecord: true,
          petNamesLabel: cleanPetsLabel,
          setAt: nowIso,
        };
      }

      return {
        wonWorldRecord: false,
        isFirstRecord: false,
        newRecordTimeMs: localFallbackTime,
        previousRecordTimeMs: localFallbackTime,
        previousHolderName: map.petWorldRecordHolderName || 'Player',
        holderId: map.petWorldRecordHolderId || '',
        holderName: map.petWorldRecordHolderName || 'Player',
        isPetWorldRecord: true,
        petNamesLabel: map.petWorldRecordPetsLabel || cleanPetsLabel,
        setAt: map.petWorldRecordSetAt || '',
      };
    });

    updateCachedMapWorldRecord(map.id, {
      petWorldRecordTimeMs: result.newRecordTimeMs,
      petWorldRecordHolderId: result.holderId,
      petWorldRecordHolderName: result.holderName,
      petWorldRecordPetsLabel: result.petNamesLabel,
      petWorldRecordSetAt: result.setAt,
    });

    const { setAt: _omitSetAt, ...cleanResult } = result;
    return cleanResult;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `maps/${map.id}`);
    if (localFallbackTime <= 0 || safeClearMs < localFallbackTime) {
      updateCachedMapWorldRecord(map.id, {
        petWorldRecordTimeMs: safeClearMs,
        petWorldRecordHolderId: holderId,
        petWorldRecordHolderName: holderName,
        petWorldRecordPetsLabel: cleanPetsLabel,
        petWorldRecordSetAt: nowIso,
      });
      return {
        wonWorldRecord: true,
        isFirstRecord: localFallbackTime <= 0,
        newRecordTimeMs: safeClearMs,
        previousRecordTimeMs: localFallbackTime > 0 ? localFallbackTime : undefined,
        previousHolderName: map.petWorldRecordHolderName || undefined,
        holderId,
        holderName,
        isPetWorldRecord: true,
        petNamesLabel: cleanPetsLabel,
      };
    }
    return {
      wonWorldRecord: false,
      isFirstRecord: false,
      newRecordTimeMs: localFallbackTime,
      previousRecordTimeMs: localFallbackTime,
      previousHolderName: map.petWorldRecordHolderName || 'Player',
      holderId: map.petWorldRecordHolderId || '',
      holderName: map.petWorldRecordHolderName || 'Player',
      isPetWorldRecord: true,
      petNamesLabel: map.petWorldRecordPetsLabel || cleanPetsLabel,
    };
  }
}

// Fetch all maps where a given player currently holds the active World Record
export async function fetchWorldRecordsHeldByPlayer(
  profileId: string,
  playerName?: string
): Promise<GameMap[]> {
  const cleanId = (profileId || '').trim();
  const cleanName = (playerName || '').trim();
  const normalizedName = cleanName.toLowerCase();

  const isGenericId =
    !cleanId ||
    cleanId === 'unknown' ||
    cleanId === 'imported' ||
    cleanId === 'system' ||
    cleanId === 'builtin' ||
    cleanId === 'player';

  const isGenericName =
    !normalizedName ||
    normalizedName === 'player' ||
    normalizedName === 'white square' ||
    normalizedName === 'anonymous' ||
    normalizedName === 'creator' ||
    normalizedName === 'community creator';

  const hydrateSnap = (docSnap: any): GameMap => {
    const data = docSnap.data();
    let elements: LevelElement[] = [];
    try {
      elements = data.elementsJson ? JSON.parse(data.elementsJson) : [];
    } catch {
      elements = [];
    }
    const customTheme = parseCustomThemeJson(data.customThemeJson);
    const themeZones = parseThemeZonesJson(data.themeZonesJson);
    const remixedFrom = parseRemixedFromJson(data.remixedFromJson);
    const music = parseMusicJson(data.musicJson);
    return {
      id: docSnap.id,
      title: censorMapTitleForDisplay(data.title, 'Untitled Map'),
      description: data.description || '',
      authorName: data.authorName || 'Creator',
      authorId: data.authorId || 'unknown',
      elements,
      ...(music ? { music } : {}),
      verified: Boolean(data.verified),
      verifiedTimeMs: data.verifiedTimeMs,
      ...hydrateWorldRecordFields(data),
      playCount: data.playCount || 0,
      clearCount: data.clearCount || 0,
      likesCount: data.likesCount || 0,
      difficulty: data.difficulty || 'Normal',
      theme: data.theme || 'Grassland',
      gameMode: data.gameMode || 'classic',
      ...(data.timeLimitSec ? { timeLimitSec: Number(data.timeLimitSec) } : {}),
      ...(customTheme ? { customTheme } : {}),
      ...(themeZones ? { themeZones } : {}),
      ...(remixedFrom ? { remixedFrom } : {}),
      ...(data.remixRootId ? { remixRootId: String(data.remixRootId) } : {}),
      createdAt: data.createdAt || new Date().toISOString(),
      isAiGenerated: Boolean(data.isAiGenerated),
      ...(data.aiPrompt ? { aiPrompt: data.aiPrompt } : {}),
    };
  };

  const cloudHeld = new Map<string, GameMap>();
  let cloudSucceeded = false;

  try {
    const queries = [];
    if (!isGenericId) {
      queries.push(
        getDocs(query(collection(db, 'maps'), where('worldRecordHolderId', '==', cleanId)))
      );
    }
    if (!isGenericName && cleanName) {
      queries.push(
        getDocs(query(collection(db, 'maps'), where('worldRecordHolderName', '==', cleanName)))
      );
    }
    if (queries.length > 0) {
      const snaps = await Promise.all(queries);
      snaps.forEach((snap) => {
        snap.forEach((docSnap) => {
          const item = hydrateSnap(docSnap);
          if (item.worldRecordTimeMs && item.worldRecordTimeMs > 0) {
            cloudHeld.set(item.id, item);
          }
        });
      });
      cloudSucceeded = true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'maps');
  }

  // Merge local/offline-only maps if not overridden by cloud
  const localPool = new Map<string, GameMap>();
  DEFAULT_MAPS.forEach((m) => localPool.set(m.id, m));
  if (!cloudSucceeded) {
    getCachedExploreMaps().forEach((m) => localPool.set(m.id, m));
    (exploreCacheMaps || []).forEach((m) => localPool.set(m.id, m));
  }
  getLocalMaps().forEach((m) => localPool.set(m.id, m));

  localPool.forEach((m) => {
    if (cloudHeld.has(m.id)) return;
    // If cloud succeeded, ignore cached/local entries that already exist on cloud (their holder may have changed)
    if (cloudSucceeded && exploreCacheMaps?.some((cm) => cm.id === m.id)) return;
    if (!m.worldRecordTimeMs || m.worldRecordTimeMs <= 0) return;

    const idMatches = !isGenericId && m.worldRecordHolderId === cleanId;
    const nameMatches =
      !isGenericName &&
      (m.worldRecordHolderName || '').trim().toLowerCase() === normalizedName;
    if (idMatches || nameMatches) {
      cloudHeld.set(m.id, m);
    }
  });

  return Array.from(cloudHeld.values()).sort((a, b) => {
    const ta = a.worldRecordSetAt ? new Date(a.worldRecordSetAt).getTime() : 0;
    const tb = b.worldRecordSetAt ? new Date(b.worldRecordSetAt).getTime() : 0;
    return tb - ta;
  });
}

export interface TransferMapsResult {
  success: boolean;
  transferredCount: number;
  recipientUsername?: string;
  recipientId?: string;
  error?: string;
}

export async function transferMapsToUser(
  mapIds: string[],
  targetUsernameInput: string,
  onProgress?: (percent: number, label: string) => void
): Promise<TransferMapsResult> {
  const cleanIds = Array.from(new Set(mapIds.map((x) => String(x || '').trim()).filter(Boolean)));
  const cleanTarget = targetUsernameInput.trim();
  if (cleanIds.length === 0) {
    return { success: false, transferredCount: 0, error: 'Select at least one map to transfer.' };
  }
  if (cleanTarget.length < 2) {
    return { success: false, transferredCount: 0, error: 'Enter the recipient username.' };
  }

  const myCreatorId = getMyCreatorId();
  const myUsername = getCurrentUsername();

  try {
    onProgress?.(12, 'Looking up recipient account...');
    const { resolveAccountRecord } = await import('./authService');
    const resolved = await resolveAccountRecord(cleanTarget);

    let recipientId = resolved?.data?.profileId || '';
    let recipientUsername = resolved?.data?.username || '';

    if (!recipientId) {
      const profSnap = await getDocs(
        query(collection(db, 'profiles'), where('nameLower', '==', cleanTarget.toLowerCase()))
      ).catch(() => null);
      if (profSnap && !profSnap.empty) {
        const d = profSnap.docs[0];
        recipientId = String(d.data()?.id || d.id);
        recipientUsername = String(d.data()?.name || cleanTarget);
      }
    }

    if (!recipientId || !recipientUsername) {
      return {
        success: false,
        transferredCount: 0,
        error: `No account found for "${cleanTarget}". Check spelling and make sure they have signed in.`,
      };
    }

    if (
      recipientId === myCreatorId ||
      recipientUsername.trim().toLowerCase() === myUsername.trim().toLowerCase()
    ) {
      return {
        success: false,
        transferredCount: 0,
        error: 'You already own these maps. Enter a different player username.',
      };
    }

    onProgress?.(35, `Transferring ${cleanIds.length} map(s) to ${recipientUsername}...`);

    const localMaps = getLocalMaps();
    const localMapById = new Map<string, GameMap>(localMaps.map((m) => [m.id, m]));
    let transferredCount = 0;

    for (let i = 0; i < cleanIds.length; i++) {
      const mapId = cleanIds[i];
      const pct = 35 + Math.round(((i + 1) / cleanIds.length) * 50);
      onProgress?.(pct, `Transferring map ${i + 1} of ${cleanIds.length}...`);

      const mapRef = doc(db, 'maps', mapId);
      const snap = await getDoc(mapRef).catch(() => null);
      if (snap && snap.exists()) {
        await updateDoc(mapRef, {
          authorId: recipientId,
          authorName: recipientUsername,
        });
        transferredCount++;
      } else {
        const localM = localMapById.get(mapId);
        if (localM) {
          await setDoc(
            mapRef,
            {
              title: (localM.title || 'Untitled Map').slice(0, 60),
              description: (localM.description || '').slice(0, 240),
              authorName: recipientUsername.slice(0, 32),
              authorId: recipientId,
              elementsJson: JSON.stringify(localM.elements || []),
              verified: Boolean(localM.verified),
              verifiedTimeMs: localM.verifiedTimeMs || 0,
              playCount: localM.playCount || 0,
              clearCount: localM.clearCount || 0,
              likesCount: localM.likesCount || 0,
              difficulty: localM.difficulty || 'Normal',
              theme: localM.theme || 'Grassland',
              gameMode: localM.gameMode || 'classic',
              ...(localM.timeLimitSec ? { timeLimitSec: Number(localM.timeLimitSec) } : {}),
              customThemeJson: localM.customTheme ? JSON.stringify(localM.customTheme).slice(0, 4000) : '',
              themeZonesJson:
                localM.themeZones && localM.themeZones.length > 0
                  ? JSON.stringify(localM.themeZones).slice(0, 12000)
                  : '',
              musicJson: serializeMusicJson(localM.music),
              remixedFromJson: localM.remixedFrom ? JSON.stringify(localM.remixedFrom).slice(0, 1000) : '',
              remixRootId: (localM.remixRootId || '').slice(0, 64),
              createdAt: localM.createdAt || new Date().toISOString(),
              isAiGenerated: Boolean(localM.isAiGenerated),
            },
            { merge: true }
          );
          transferredCount++;
        }
      }
    }

    onProgress?.(90, 'Updating ownership records...');
    const remainingLocal = localMaps.filter((m) => !cleanIds.includes(m.id));
    try {
      localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(remainingLocal));
    } catch {}

    if (exploreCacheMaps) {
      exploreCacheMaps = exploreCacheMaps.map((m) =>
        cleanIds.includes(m.id)
          ? { ...m, authorId: recipientId, authorName: recipientUsername }
          : m
      );
      saveCachedExploreMaps(exploreCacheMaps);
    }

    try {
      await Promise.all([
        myCreatorId
          ? setDoc(
              doc(db, 'accounts', myCreatorId),
              { ownedMapIds: arrayRemove(...cleanIds) },
              { merge: true }
            ).catch(() => {})
          : Promise.resolve(),
        setDoc(
          doc(db, 'accounts', recipientId),
          { ownedMapIds: arrayUnion(...cleanIds) },
          { merge: true }
        ).catch(() => {}),
      ]);
    } catch {}

    window.dispatchEvent(new CustomEvent('cag_maps_updated'));
    onProgress?.(100, 'Transfer complete!');

    return {
      success: true,
      transferredCount,
      recipientUsername,
      recipientId,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'maps');
    return {
      success: false,
      transferredCount: 0,
      error: err instanceof Error ? err.message : 'Failed to transfer maps.',
    };
  }
}


