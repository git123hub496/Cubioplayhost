import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AvatarConfig,
  GameMap,
  OpenCubioMap,
  OpenCubioMascotConfig,
  OpenCubioSite,
} from '../types';
import { getMyCreatorId } from './mapStorage';

const SITES_COLLECTION = 'opencubio_sites';
const MAPS_COLLECTION = 'opencubio_maps';

export const RESERVED_TOP_ROUTES = new Set([
  'home',
  'workshop',
  'survive',
  'explore',
  'cubio',
  'pets',
  'market',
  'chat',
  'forums',
  'feedback',
  'monitor',
  'fetcher',
  'embed',
  'mashups',
  'cubiomas',
  'shacks',
  'addon',
  'plugins',
  'leaderboards',
  'sound-editor',
  'play',
  'edit',
  'world',
  'room',
  'opencubio',
  'api',
  'ws',
  'assets',
]);

export const DEFAULT_OPENCUBIO_MASCOT: OpenCubioMascotConfig = {
  name: 'Site Cubio',
  color: '#38bdf8',
  eyeStyle: 'happy',
  hat: 'none',
  trail: 'sparkle',
  greeting: 'Welcome to my hosted openCubio world! Pick any level below or open the editor.',
  chatbotPersona: 'Friendly guide helping players explore this hosted openCubio site and its custom levels.',
};

export function normalizeUsernameForSiteUrl(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '');
}

export function normalizeSiteSlug(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned;
}

export function getOpenCubioSitePath(site: Pick<OpenCubioSite, 'username' | 'siteSlug'>): string {
  return `/${encodeURIComponent(site.username)}/${encodeURIComponent(site.siteSlug)}`;
}

export function getOpenCubioExplorePath(username: string): string {
  return `/opencubio/${encodeURIComponent(username)}/explore`;
}

function hydrateSiteDoc(raw: Record<string, any>): OpenCubioSite {
  let mascot: OpenCubioMascotConfig = { ...DEFAULT_OPENCUBIO_MASCOT };
  if (typeof raw.mascotJson === 'string' && raw.mascotJson.trim()) {
    try {
      const parsed = JSON.parse(raw.mascotJson);
      if (parsed && typeof parsed === 'object') {
        mascot = {
          name: String(parsed.name || DEFAULT_OPENCUBIO_MASCOT.name).slice(0, 24),
          color: String(parsed.color || DEFAULT_OPENCUBIO_MASCOT.color),
          eyeStyle: (parsed.eyeStyle || DEFAULT_OPENCUBIO_MASCOT.eyeStyle) as AvatarConfig['eyeStyle'],
          hat: (parsed.hat || DEFAULT_OPENCUBIO_MASCOT.hat) as AvatarConfig['hat'],
          trail: (parsed.trail || DEFAULT_OPENCUBIO_MASCOT.trail) as AvatarConfig['trail'],
          greeting: String(parsed.greeting || DEFAULT_OPENCUBIO_MASCOT.greeting).slice(0, 180),
          chatbotPersona: String(parsed.chatbotPersona || DEFAULT_OPENCUBIO_MASCOT.chatbotPersona).slice(0, 400),
        };
      }
    } catch {}
  }

  return {
    ownerId: String(raw.ownerId || ''),
    username: String(raw.username || 'player'),
    usernameLower: String(raw.usernameLower || String(raw.username || 'player').toLowerCase()),
    siteSlug: String(raw.siteSlug || 'world'),
    slugLower: String(raw.slugLower || String(raw.siteSlug || 'world').toLowerCase()),
    siteTitle: String(raw.siteTitle || 'My openCubio Site'),
    tagline: String(raw.tagline || ''),
    mascot,
    hasAiKey: Boolean(raw.hasAiKey),
    mapCount: typeof raw.mapCount === 'number' ? raw.mapCount : 0,
    createdAt: String(raw.createdAt || new Date().toISOString()),
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
  };
}

function hydrateOpenCubioMapDoc(raw: Record<string, any>): OpenCubioMap {
  let elements: GameMap['elements'] = [];
  if (typeof raw.elementsJson === 'string') {
    try {
      const parsed = JSON.parse(raw.elementsJson);
      if (Array.isArray(parsed)) elements = parsed;
    } catch {}
  }
  let customTheme: GameMap['customTheme'];
  if (typeof raw.customThemeJson === 'string' && raw.customThemeJson) {
    try {
      customTheme = JSON.parse(raw.customThemeJson);
    } catch {}
  }
  let themeZones: GameMap['themeZones'];
  if (typeof raw.themeZonesJson === 'string' && raw.themeZonesJson) {
    try {
      themeZones = JSON.parse(raw.themeZonesJson);
    } catch {}
  }
  let music: GameMap['music'];
  if (typeof raw.musicJson === 'string' && raw.musicJson) {
    try {
      music = JSON.parse(raw.musicJson);
    } catch {}
  }

  return {
    id: String(raw.id || ''),
    siteOwnerId: String(raw.siteOwnerId || ''),
    siteUsername: String(raw.siteUsername || ''),
    siteUsernameLower: String(raw.siteUsernameLower || ''),
    siteSlug: String(raw.siteSlug || ''),
    title: String(raw.title || 'Untitled Map'),
    description: String(raw.description || ''),
    authorName: String(raw.authorName || raw.siteUsername || 'Creator'),
    authorId: String(raw.authorId || raw.siteOwnerId || ''),
    elements,
    verified: Boolean(raw.verified),
    verifiedTimeMs: typeof raw.verifiedTimeMs === 'number' ? raw.verifiedTimeMs : undefined,
    difficulty: (raw.difficulty || 'Normal') as GameMap['difficulty'],
    theme: String(raw.theme || 'Grassland'),
    gameMode: (raw.gameMode || 'classic') as GameMap['gameMode'],
    timeLimitSec: typeof raw.timeLimitSec === 'number' ? raw.timeLimitSec : undefined,
    disableBottomDeathLine: Boolean(raw.disableBottomDeathLine),
    customTheme,
    themeZones,
    music,
    playCount: typeof raw.playCount === 'number' ? raw.playCount : 0,
    clearCount: typeof raw.clearCount === 'number' ? raw.clearCount : 0,
    likesCount: typeof raw.likesCount === 'number' ? raw.likesCount : 0,
    createdAt: String(raw.createdAt || new Date().toISOString()),
  };
}

export async function getMyOpenCubioSite(ownerId: string, username: string): Promise<OpenCubioSite | null> {
  const cleanOwner = String(ownerId || getMyCreatorId()).trim();
  const cleanUserLower = normalizeUsernameForSiteUrl(username).toLowerCase();
  try {
    if (cleanOwner) {
      const snap = await getDoc(doc(db, SITES_COLLECTION, cleanOwner));
      if (snap.exists()) {
        return hydrateSiteDoc(snap.data());
      }
    }
    if (cleanUserLower) {
      const q = query(
        collection(db, SITES_COLLECTION),
        where('usernameLower', '==', cleanUserLower),
        limit(1)
      );
      const res = await getDocs(q);
      if (!res.empty) {
        return hydrateSiteDoc(res.docs[0].data());
      }
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, SITES_COLLECTION);
    return null;
  }
}

export async function getOpenCubioSiteByPath(
  username: string,
  slug: string
): Promise<OpenCubioSite | null> {
  const uLower = decodeURIComponent(String(username || '')).trim().toLowerCase();
  const sLower = decodeURIComponent(String(slug || '')).trim().toLowerCase();
  if (!uLower || !sLower) return null;
  try {
    const q = query(
      collection(db, SITES_COLLECTION),
      where('usernameLower', '==', uLower),
      where('slugLower', '==', sLower),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return hydrateSiteDoc(snap.docs[0].data());
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, SITES_COLLECTION);
    return null;
  }
}

export async function getOpenCubioSiteByUsername(username: string): Promise<OpenCubioSite | null> {
  const uLower = decodeURIComponent(String(username || '')).trim().toLowerCase();
  if (!uLower) return null;
  try {
    const q = query(
      collection(db, SITES_COLLECTION),
      where('usernameLower', '==', uLower),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return hydrateSiteDoc(snap.docs[0].data());
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, SITES_COLLECTION);
    return null;
  }
}

export async function listAllOpenCubioSites(maxCount = 40): Promise<OpenCubioSite[]> {
  try {
    const q = query(collection(db, SITES_COLLECTION), limit(maxCount));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => hydrateSiteDoc(d.data()));
    list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, SITES_COLLECTION);
    return [];
  }
}

export interface SaveOpenCubioSiteParams {
  ownerId: string;
  username: string;
  siteSlug: string;
  siteTitle: string;
  tagline: string;
  mascot: OpenCubioMascotConfig;
  geminiApiKey?: string;
  clearApiKey?: boolean;
}

export async function saveOpenCubioSite(params: SaveOpenCubioSiteParams): Promise<OpenCubioSite> {
  const ownerId = String(params.ownerId || getMyCreatorId()).trim();
  if (!ownerId) {
    throw new Error('Sign in or pick a profile name before creating your openCubio site.');
  }
  const cleanUsername = normalizeUsernameForSiteUrl(params.username);
  if (!cleanUsername) {
    throw new Error('Your username must use letters, numbers, dashes, or underscores.');
  }
  const usernameLower = cleanUsername.toLowerCase();
  if (RESERVED_TOP_ROUTES.has(usernameLower)) {
    throw new Error(`Username "${cleanUsername}" conflicts with a reserved platform route.`);
  }

  const slug = normalizeSiteSlug(params.siteSlug);
  if (!slug || slug.length < 2) {
    throw new Error('Site URL path must be at least 2 characters (letters, numbers, dashes, or underscores).');
  }
  const slugLower = slug.toLowerCase();

  const cleanTitle = String(params.siteTitle || '').trim().slice(0, 80);
  if (!cleanTitle) {
    throw new Error('Please give your openCubio site a title.');
  }

  // Enforce 1 site per account across both ownerId and usernameLower
  const existingByOwnerSnap = await getDoc(doc(db, SITES_COLLECTION, ownerId));
  const existingByUserQ = query(
    collection(db, SITES_COLLECTION),
    where('usernameLower', '==', usernameLower),
    limit(1)
  );
  const existingByUserSnap = await getDocs(existingByUserQ);
  if (!existingByUserSnap.empty) {
    const foundOwnerId = String(existingByUserSnap.docs[0].data()?.ownerId || '');
    if (foundOwnerId && foundOwnerId !== ownerId) {
      throw new Error(`An openCubio site already exists for "${cleanUsername}".`);
    }
  }

  const existingData = existingByOwnerSnap.exists() ? existingByOwnerSnap.data() : null;
  const nowIso = new Date().toISOString();

  let hasAiKey = Boolean(existingData?.hasAiKey);
  const rawApiKey = typeof params.geminiApiKey === 'string' ? params.geminiApiKey.trim() : '';

  const sitePayload = {
    ownerId,
    username: cleanUsername,
    usernameLower,
    siteSlug: slug,
    slugLower,
    siteTitle: cleanTitle,
    tagline: String(params.tagline || '').trim().slice(0, 240),
    mascotJson: JSON.stringify({
      name: String(params.mascot.name || 'Site Cubio').trim().slice(0, 24) || 'Site Cubio',
      color: params.mascot.color || '#38bdf8',
      eyeStyle: params.mascot.eyeStyle || 'happy',
      hat: params.mascot.hat || 'none',
      trail: params.mascot.trail || 'sparkle',
      greeting: String(params.mascot.greeting || '').trim().slice(0, 180),
      chatbotPersona: String(params.mascot.chatbotPersona || '').trim().slice(0, 400),
    }),
    hasAiKey: params.clearApiKey ? false : rawApiKey ? true : hasAiKey,
    mapCount: typeof existingData?.mapCount === 'number' ? existingData.mapCount : 0,
    createdAt: String(existingData?.createdAt || nowIso),
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(db, SITES_COLLECTION, ownerId), sitePayload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, SITES_COLLECTION);
    throw new Error('Could not save your openCubio site right now.');
  }

  if (rawApiKey || params.clearApiKey) {
    const resp = await fetch('/api/opencubio/save-key', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ownerId,
        usernameLower,
        apiKey: params.clearApiKey ? '' : rawApiKey,
        clear: Boolean(params.clearApiKey),
      }),
    });
    const body = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(body?.error || 'Saved site settings, but could not store the API key.');
    }
    hasAiKey = Boolean(body?.hasAiKey);
    sitePayload.hasAiKey = hasAiKey;
  }

  // Sync siteSlug onto any existing maps hosted on this user's openCubio site
  try {
    const myMapsQ = query(collection(db, MAPS_COLLECTION), where('siteOwnerId', '==', ownerId));
    const myMapsSnap = await getDocs(myMapsQ);
    await Promise.all(
      myMapsSnap.docs.map((d) =>
        setDoc(
          doc(db, MAPS_COLLECTION, d.id),
          {
            siteUsername: cleanUsername,
            siteUsernameLower: usernameLower,
            siteSlug: slug,
            updatedAt: nowIso,
          },
          { merge: true }
        )
      )
    );
  } catch {}

  return hydrateSiteDoc(sitePayload);
}

export async function fetchOpenCubioMapsByUsername(username: string): Promise<OpenCubioMap[]> {
  const uLower = decodeURIComponent(String(username || '')).trim().toLowerCase();
  if (!uLower) return [];
  try {
    const q = query(collection(db, MAPS_COLLECTION), where('siteUsernameLower', '==', uLower));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => hydrateOpenCubioMapDoc(d.data()));
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, MAPS_COLLECTION);
    return [];
  }
}

export async function publishOpenCubioMap(site: OpenCubioSite, map: GameMap): Promise<{ mapId: string }> {
  const mapId = String(map.id || `OCM-${Date.now().toString(36).toUpperCase()}`);
  const nowIso = new Date().toISOString();

  const docPayload: Record<string, any> = {
    id: mapId,
    siteOwnerId: site.ownerId,
    siteUsername: site.username,
    siteUsernameLower: site.usernameLower,
    siteSlug: site.siteSlug,
    title: String(map.title || 'Untitled Map').trim().slice(0, 60) || 'Untitled Map',
    description: String(map.description || '').trim().slice(0, 240),
    authorName: String(map.authorName || site.username).trim().slice(0, 32),
    authorId: String(map.authorId || site.ownerId),
    elementsJson: JSON.stringify(Array.isArray(map.elements) ? map.elements : []),
    verified: Boolean(map.verified),
    ...(typeof map.verifiedTimeMs === 'number' ? { verifiedTimeMs: map.verifiedTimeMs } : {}),
    difficulty: map.difficulty || 'Normal',
    theme: map.theme || 'Grassland',
    gameMode: map.gameMode || 'classic',
    ...(typeof map.timeLimitSec === 'number' ? { timeLimitSec: map.timeLimitSec } : {}),
    ...(typeof map.disableBottomDeathLine === 'boolean'
      ? { disableBottomDeathLine: map.disableBottomDeathLine }
      : {}),
    ...(map.customTheme ? { customThemeJson: JSON.stringify(map.customTheme) } : {}),
    ...(map.themeZones ? { themeZonesJson: JSON.stringify(map.themeZones) } : {}),
    ...(map.music ? { musicJson: JSON.stringify(map.music) } : {}),
    playCount: typeof map.playCount === 'number' ? map.playCount : 0,
    clearCount: typeof map.clearCount === 'number' ? map.clearCount : 0,
    likesCount: typeof map.likesCount === 'number' ? map.likesCount : 0,
    createdAt: map.createdAt || nowIso,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(db, MAPS_COLLECTION, mapId), docPayload, { merge: true });
    // Update hosted map count on the parent site
    const allMaps = await fetchOpenCubioMapsByUsername(site.username);
    await setDoc(
      doc(db, SITES_COLLECTION, site.ownerId),
      { mapCount: allMaps.length, updatedAt: nowIso },
      { merge: true }
    );
    return { mapId };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, MAPS_COLLECTION);
    throw new Error('Could not publish map to your openCubio site.');
  }
}

export async function deleteOpenCubioMap(mapId: string, siteOwnerId: string, username: string): Promise<void> {
  try {
    await deleteDoc(doc(db, MAPS_COLLECTION, mapId));
    const allMaps = await fetchOpenCubioMapsByUsername(username);
    await setDoc(
      doc(db, SITES_COLLECTION, siteOwnerId),
      { mapCount: allMaps.length, updatedAt: new Date().toISOString() },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, MAPS_COLLECTION);
    throw new Error('Could not delete openCubio map.');
  }
}

export interface OpenCubioChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export async function sendOpenCubioChatbotMessage(
  siteOwnerId: string,
  history: OpenCubioChatMessage[],
  message: string
): Promise<string> {
  const resp = await fetch('/api/opencubio/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      siteOwnerId,
      history: history.slice(-10),
      message,
    }),
  });
  const body = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(body?.error || 'Could not reach the site AI chatbot.');
  }
  return String(body?.reply || '');
}
