import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  updateDoc,
  increment,
  query,
  orderBy,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GameWorld, GameMap, WorldLevelEntry } from '../types';
import { fetchMapById, getMyCreatorId, isLocalAccountMode } from './mapStorage';
import {
  censorMapTitleForDisplay,
  isCensoredMapTitle,
  isPlaceholderOrMissingTitle,
} from './profanityFilter';

const LOCAL_WORLDS_KEY = 'cag_local_worlds';
const LIKED_WORLDS_KEY = 'cag_liked_worlds';
const WORLD_PROGRESS_KEY = 'cag_world_progress';

export function generateWorldId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = 'WLD-';
  for (let i = 0; i < 5; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function getLocalWorlds(): GameWorld[] {
  try {
    const raw = localStorage.getItem(LOCAL_WORLDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalWorld(world: GameWorld): void {
  const safeTitle = isCensoredMapTitle(world.title)
    ? censorMapTitleForDisplay(world.title, 'Untitled World')
    : world.title;
  const isLocal = isLocalAccountMode();
  const myId = getMyCreatorId();
  const worlds = getLocalWorlds();
  const idx = worlds.findIndex((w) => w.id === world.id);
  const updated: GameWorld = {
    ...world,
    title: safeTitle,
    ...(isLocal ? { authorId: myId, published: false, localOnly: true } : {}),
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) {
    worlds[idx] = updated;
  } else {
    worlds.unshift(updated);
  }
  try {
    localStorage.setItem(LOCAL_WORLDS_KEY, JSON.stringify(worlds));
  } catch {}
}

export function deleteLocalWorld(worldId: string): void {
  const worlds = getLocalWorlds().filter((w) => w.id !== worldId);
  try {
    localStorage.setItem(LOCAL_WORLDS_KEY, JSON.stringify(worlds));
  } catch {}
}

export async function deleteWorldFromEverywhere(worldId: string): Promise<void> {
  const target = getLocalWorlds().find((w) => w.id === worldId);
  deleteLocalWorld(worldId);
  if (isLocalAccountMode() || target?.localOnly) return;
  try {
    await deleteDoc(doc(db, 'worlds', worldId));
  } catch {}
}

function hydrateWorldDoc(id: string, data: any): GameWorld {
  let rawLevels: any[] = [];
  if (typeof data.levelsJson === 'string') {
    try {
      const parsed = JSON.parse(data.levelsJson);
      if (Array.isArray(parsed)) rawLevels = parsed;
    } catch {}
  } else if (Array.isArray(data.levels)) {
    rawLevels = data.levels;
  }

  const levels: WorldLevelEntry[] = rawLevels.map((l, idx) => ({
    id: String(l.id || `${l.mapId || 'stage'}_${idx}`),
    mapId: String(l.mapId || ''),
    title: censorMapTitleForDisplay(String(l.title || l.mapTitle || 'Untitled Stage'), 'Untitled Stage'),
    theme: l.theme || 'Grassland',
    difficulty: l.difficulty || 'Normal',
    gameMode: l.gameMode,
    verified: Boolean(l.verified ?? true),
    mapSnapshot: l.mapSnapshot,
  }));

  return {
    id: String(data.id || id),
    title: censorMapTitleForDisplay(String(data.title || 'Untitled World'), 'Untitled World'),
    description: String(data.description || ''),
    authorName: String(data.authorName || 'Creator'),
    authorId: String(data.authorId || ''),
    levels,
    published: Boolean(data.published ?? true),
    playCount: Number(data.playCount ?? data.playsCount ?? 0),
    clearCount: Number(data.clearCount ?? data.clearsCount ?? 0),
    likesCount: Number(data.likesCount || 0),
    createdAt: String(data.createdAt || new Date().toISOString()),
    updatedAt: String(data.updatedAt || new Date().toISOString()),
  };
}

export async function resolveWorldLevels(levels: WorldLevelEntry[]): Promise<WorldLevelEntry[]> {
  return Promise.all(
    levels.map(async (entry) => {
      if (entry.mapSnapshot && Array.isArray(entry.mapSnapshot.elements)) {
        return entry;
      }
      const fetched = await fetchMapById(entry.mapId).catch(() => null);
      if (fetched) {
        return {
          ...entry,
          title: fetched.title || entry.title,
          theme: fetched.theme || entry.theme,
          difficulty: fetched.difficulty || entry.difficulty,
          gameMode: fetched.gameMode || entry.gameMode,
          verified: Boolean(fetched.verified ?? entry.verified),
          mapSnapshot: fetched,
        };
      }
      return entry;
    })
  );
}

export async function resolveWorldStageMap(entry: WorldLevelEntry): Promise<GameMap | null> {
  if (entry.mapSnapshot && Array.isArray(entry.mapSnapshot.elements)) {
    return entry.mapSnapshot;
  }
  return fetchMapById(entry.mapId);
}

export async function publishWorldToCloud(world: GameWorld): Promise<GameWorld> {
  if (isLocalAccountMode() || world.localOnly) {
    throw new Error(
      'Local accounts cannot publish worlds to the cloud. Make your account public in Settings first.'
    );
  }
  if (isPlaceholderOrMissingTitle(world.title, 'world')) {
    throw new Error('Please give your World a custom name before publishing.');
  }
  if (isCensoredMapTitle(world.title)) {
    throw new Error('World name contains inappropriate language and cannot be published.');
  }
  const resolvedLevels = await resolveWorldLevels(world.levels);
  const now = new Date().toISOString();
  const payload: GameWorld = {
    ...world,
    authorId: world.authorId || getMyCreatorId(),
    levels: resolvedLevels,
    published: true,
    updatedAt: now,
    createdAt: world.createdAt || now,
  };

  saveLocalWorld(payload);

  const docData = {
    id: payload.id,
    title: payload.title,
    description: payload.description || '',
    authorName: payload.authorName || 'Creator',
    authorId: payload.authorId,
    levelsJson: JSON.stringify(payload.levels),
    published: true,
    playCount: payload.playCount || 0,
    clearCount: payload.clearCount || 0,
    likesCount: payload.likesCount || 0,
    createdAt: payload.createdAt,
    updatedAt: payload.updatedAt,
  };

  try {
    await setDoc(doc(db, 'worlds', payload.id), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `worlds/${payload.id}`);
  }

  return payload;
}

const CACHED_EXPLORE_WORLDS_KEY = 'cag_cached_explore_worlds';
const WORLDS_CACHE_TTL_MS = 60_000;
let worldsCache: GameWorld[] | null = null;
let worldsCacheTime = 0;
let worldsInFlight: Promise<GameWorld[]> | null = null;

function getCachedExploreWorlds(): GameWorld[] {
  try {
    const raw = localStorage.getItem(CACHED_EXPLORE_WORLDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function invalidateWorldsCache(): void {
  worldsCache = null;
  worldsCacheTime = 0;
}

export async function fetchAllExploreWorlds(forceRefresh = false): Promise<GameWorld[]> {
  if (!forceRefresh && worldsCache && Date.now() - worldsCacheTime < WORLDS_CACHE_TTL_MS) {
    return worldsCache;
  }
  if (!forceRefresh && worldsInFlight) {
    return worldsInFlight;
  }

  const runFetch = async (): Promise<GameWorld[]> => {
    const byId = new Map<string, GameWorld>();
    for (const cached of getCachedExploreWorlds()) {
      if (!cached.localOnly) byId.set(cached.id, cached);
    }
    for (const local of getLocalWorlds()) {
      if (!local.localOnly) byId.set(local.id, local);
    }

    try {
      const q = query(collection(db, 'worlds'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      const cloudWorlds: GameWorld[] = [];
      snap.forEach((d) => {
        const hydrated = hydrateWorldDoc(d.id, d.data());
        byId.set(hydrated.id, hydrated);
        cloudWorlds.push(hydrated);
      });
      try {
        localStorage.setItem(CACHED_EXPLORE_WORLDS_KEY, JSON.stringify(cloudWorlds.slice(0, 60)));
      } catch {}
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'worlds');
    }

    const sorted = Array.from(byId.values()).sort(
      (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
    );
    worldsCache = sorted;
    worldsCacheTime = Date.now();
    return sorted;
  };

  worldsInFlight = runFetch().finally(() => {
    worldsInFlight = null;
  });

  return worldsInFlight;
}

export async function fetchWorldById(worldId: string): Promise<GameWorld | null> {
  const myId = getMyCreatorId();
  const rawLocal = getLocalWorlds().find((w) => w.id.toLowerCase() === worldId.toLowerCase());
  const local = rawLocal && rawLocal.localOnly && rawLocal.authorId !== myId ? undefined : rawLocal;
  if (local?.localOnly) {
    return local;
  }
  try {
    const snap = await getDoc(doc(db, 'worlds', worldId));
    if (snap.exists()) {
      return hydrateWorldDoc(snap.id, snap.data());
    }
  } catch {}
  return local || null;
}

export async function incrementWorldPlays(worldId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'worlds', worldId), { playCount: increment(1) });
  } catch {}
}

export async function incrementWorldClears(worldId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'worlds', worldId), { clearCount: increment(1) });
  } catch {}
}

export function hasLikedWorld(worldId: string): boolean {
  try {
    const raw = localStorage.getItem(LIKED_WORLDS_KEY);
    if (!raw) return false;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.includes(worldId);
  } catch {
    return false;
  }
}

export async function likeWorld(worldId: string): Promise<boolean> {
  if (hasLikedWorld(worldId)) return false;
  try {
    const raw = localStorage.getItem(LIKED_WORLDS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(arr) ? [...arr, worldId] : [worldId];
    localStorage.setItem(LIKED_WORLDS_KEY, JSON.stringify(next));
  } catch {}

  try {
    await updateDoc(doc(db, 'worlds', worldId), { likesCount: increment(1) });
  } catch {}
  return true;
}

export function getWorldClearedStages(worldId: string): number[] {
  try {
    const raw = localStorage.getItem(WORLD_PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const arr = parsed?.[worldId];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function markWorldStageCleared(worldId: string, stageIndex: number): number[] {
  try {
    const raw = localStorage.getItem(WORLD_PROGRESS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const current: number[] = Array.isArray(parsed[worldId]) ? parsed[worldId] : [];
    if (!current.includes(stageIndex)) {
      current.push(stageIndex);
    }
    parsed[worldId] = current;
    localStorage.setItem(WORLD_PROGRESS_KEY, JSON.stringify(parsed));
    return current;
  } catch {
    return [stageIndex];
  }
}
