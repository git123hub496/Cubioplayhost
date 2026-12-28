import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { getStoredAuthSession, resolveAccountRecord } from './authService';
import { invalidateMapsCloudCache } from './mapStorage';
import { invalidateLeaderboardCache } from './leaderboardService';

/**
 * NOTE ON SECURITY
 * Cubio's "admin" status is decided in the browser from the signed-in session. The app does
 * not use Firebase Auth and firestore.rules currently allow everyone to read/write, so this
 * hides the admin tools but cannot, by itself, stop a determined person who talks to
 * Firestore directly. See the README notes delivered with this update for the hardening path.
 */
const ADMIN_USERNAMES = new Set(['cubio', 'adrian_']);

export function isCubioAdmin(): boolean {
  const session = getStoredAuthSession();
  return Boolean(
    session &&
      session.authenticated &&
      ADMIN_USERNAMES.has(session.username.trim().toLowerCase())
  );
}

// ---------------------------------------------------------------- devices & warnings

const DEVICE_ID_KEY = 'cubio_device_id';
const ACKED_KEY = 'cubio_acked_warnings';

export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = `dev_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return 'dev_unknown';
  }
}

export interface DeviceRecord {
  id: string;
  username: string;
  platform: string;
  lastSeen: string;
}

/** Called by every signed-in client so Cubio can see/target devices from /monitor. */
export async function sendDeviceHeartbeat(): Promise<void> {
  const session = getStoredAuthSession();
  if (!session?.authenticated) return;
  const id = getDeviceId();
  try {
    await setDoc(
      doc(db, 'devices', id),
      {
        username: session.username,
        usernameLower: session.username.trim().toLowerCase(),
        platform: (navigator.userAgent || '').slice(0, 120),
        lastSeen: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `devices/${id}`);
  }
}

export type WarningSeverity = 'notice' | 'warning' | 'final';

export interface DeviceWarning {
  id: string;
  /** 'all' | 'user:<lowercase name>' | 'device:<id>' */
  target: string;
  targetLabel: string;
  message: string;
  severity: WarningSeverity;
  createdAt: string;
  from: string;
}

export async function sendWarning(params: {
  target: 'all' | { user: string } | { device: string };
  targetLabel: string;
  message: string;
  severity: WarningSeverity;
}): Promise<void> {
  if (!isCubioAdmin()) throw new Error('Only Cubio or Adrian_ can send warnings.');
  const message = params.message.trim().slice(0, 500);
  if (!message) throw new Error('Write a message first.');
  const session = getStoredAuthSession();
  const senderName = session?.username?.trim() || 'Cubio';
  const target =
    params.target === 'all'
      ? 'all'
      : 'user' in params.target
        ? `user:${params.target.user.trim().toLowerCase()}`
        : `device:${params.target.device}`;
  const id = `warn_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const warning: DeviceWarning = {
    id,
    target,
    targetLabel: params.targetLabel.slice(0, 60),
    message,
    severity: params.severity,
    createdAt: new Date().toISOString(),
    from: senderName,
  };
  await setDoc(doc(db, 'device_warnings', id), warning);
}

function readAcked(): string[] {
  try {
    const raw = localStorage.getItem(ACKED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function acknowledgeWarning(id: string): void {
  try {
    localStorage.setItem(ACKED_KEY, JSON.stringify([...readAcked(), id].slice(-200)));
  } catch {}
}

/** Listens for warnings aimed at everyone, this account, or this device. */
export function subscribeMyWarnings(onChange: (warnings: DeviceWarning[]) => void): () => void {
  const session = getStoredAuthSession();
  const targets = ['all', `device:${getDeviceId()}`];
  if (session?.username) targets.push(`user:${session.username.trim().toLowerCase()}`);

  const sevenDaysAgo = new Date(Date.now() - 7 * 86400_000).toISOString();
  const q = query(collection(db, 'device_warnings'), where('target', 'in', targets), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const acked = new Set(readAcked());
      const list: DeviceWarning[] = [];
      snap.forEach((d) => {
        const data = d.data() as DeviceWarning;
        if (acked.has(d.id) || (data.createdAt || '') < sevenDaysAgo) return;
        list.push({ ...data, id: d.id });
      });
      list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      onChange(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'device_warnings')
  );
}

export async function listRecentDevices(): Promise<DeviceRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'devices'), orderBy('lastSeen', 'desc'), limit(60)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeviceRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'devices');
    return [];
  }
}

export async function listRecentWarnings(): Promise<DeviceWarning[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'device_warnings'), orderBy('createdAt', 'desc'), limit(25))
    );
    return snap.docs.map((d) => ({ ...(d.data() as DeviceWarning), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'device_warnings');
    return [];
  }
}

export async function deleteWarning(id: string): Promise<void> {
  if (!isCubioAdmin()) return;
  await deleteDoc(doc(db, 'device_warnings', id));
}

// ---------------------------------------------------------------- storage report

export const MONITORED_COLLECTIONS = [
  'maps',
  'worlds',
  'addons',
  'plugins',
  'sound_tracks',
  'accounts',
  'profiles',
  'pet_wallets',
  'chat_rooms',
  'devices',
  'device_warnings',
  'cubio',
  'chat_meta',
  'feedback',
  'page_views',
  'page_view_meta',
] as const;

export interface CollectionUsage {
  name: string;
  docs: number;
  approxBytes: number;
}

export interface StorageReport {
  collections: CollectionUsage[];
  chatMessagesToday: number;
  totalDocs: number;
  totalApproxBytes: number;
  browser: { localStorageBytes: number; quotaBytes?: number; usageBytes?: number };
  generatedAt: string;
}

export async function buildStorageReport(): Promise<StorageReport> {
  const collections: CollectionUsage[] = [];
  for (const name of MONITORED_COLLECTIONS) {
    try {
      const snap = await getDocs(collection(db, name));
      let bytes = 0;
      snap.forEach((d) => {
        // Never count/ship password hashes around in the UI.
        bytes += JSON.stringify(d.data()).length + d.id.length;
      });
      collections.push({ name, docs: snap.size, approxBytes: bytes });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, name);
      collections.push({ name, docs: 0, approxBytes: 0 });
    }
  }

  let chatMessagesToday = 0;
  try {
    const rooms = await getDocs(collection(db, 'chat_rooms'));
    const counts = await Promise.all(
      rooms.docs.map((r) =>
        getCountFromServer(collection(r.ref, 'messages'))
          .then((c) => c.data().count)
          .catch(() => 0)
      )
    );
    chatMessagesToday = counts.reduce((a, b) => a + b, 0);
  } catch {}

  let localStorageBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i) || '';
      localStorageBytes += (k.length + (localStorage.getItem(k) || '').length) * 2;
    }
  } catch {}
  let quotaBytes: number | undefined;
  let usageBytes: number | undefined;
  try {
    const est = await navigator.storage?.estimate?.();
    quotaBytes = est?.quota;
    usageBytes = est?.usage;
  } catch {}

  return {
    collections,
    chatMessagesToday,
    totalDocs: collections.reduce((a, c) => a + c.docs, 0),
    totalApproxBytes: collections.reduce((a, c) => a + c.approxBytes, 0),
    browser: { localStorageBytes, quotaBytes, usageBytes },
    generatedAt: new Date().toISOString(),
  };
}

export function formatBytes(n: number): string {
  if (!n) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

// ---------------------------------------------------------------- admin edit / transfer (no passwords)

export async function adminReadDoc(col: string, id: string): Promise<Record<string, unknown> | null> {
  if (!isCubioAdmin()) throw new Error('Only Cubio or Adrian_ can do this.');
  const snap = await getDoc(doc(db, col, id));
  return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
}

export async function adminWriteDoc(col: string, id: string, data: Record<string, unknown>): Promise<void> {
  if (!isCubioAdmin()) throw new Error('Only Cubio or Adrian_ can do this.');
  await setDoc(doc(db, col, id), data);
}

export async function adminDeleteDoc(col: string, id: string): Promise<void> {
  if (!isCubioAdmin()) throw new Error('Only Cubio or Adrian_ can do this.');
  await deleteDoc(doc(db, col, id));
}

/** Move a map to another player. Unlike the player-facing transfer, no ownership/password check. */
export async function adminTransferMap(mapId: string, newOwnerName: string): Promise<string> {
  if (!isCubioAdmin()) throw new Error('Only Cubio or Adrian_ can do this.');
  const target = await resolveAccountRecord(newOwnerName);
  if (!target) throw new Error(`No account named "${newOwnerName}".`);
  const newId = String(target.data.profileId || target.id);
  const newName = String(target.data.username || newOwnerName);

  const mapRef = doc(db, 'maps', mapId);
  const mapSnap = await getDoc(mapRef);
  if (!mapSnap.exists()) throw new Error(`No map with id "${mapId}".`);
  const oldId = String(mapSnap.data().authorId || '');

  await updateDoc(mapRef, { authorId: newId, authorName: newName });
  if (oldId) {
    await setDoc(doc(db, 'accounts', oldId), { ownedMapIds: arrayRemove(mapId) }, { merge: true }).catch(() => {});
  }
  await setDoc(doc(db, 'accounts', target.id), { ownedMapIds: arrayUnion(mapId) }, { merge: true }).catch(() => {});
  window.dispatchEvent(new CustomEvent('cag_maps_updated'));
  return newName;
}

/** Move a world to another player without ownership/password checks. */
export async function adminTransferWorld(worldId: string, newOwnerName: string): Promise<string> {
  if (!isCubioAdmin()) throw new Error('Only Cubio or Adrian_ can do this.');
  const target = await resolveAccountRecord(newOwnerName);
  if (!target) throw new Error(`No account named "${newOwnerName}".`);
  const newId = String(target.data.profileId || target.id);
  const newName = String(target.data.username || newOwnerName);

  const worldRef = doc(db, 'worlds', worldId);
  const worldSnap = await getDoc(worldRef);
  if (!worldSnap.exists()) throw new Error(`No world with id "${worldId}".`);

  await updateDoc(worldRef, { authorId: newId, authorName: newName, updatedAt: new Date().toISOString() });
  window.dispatchEvent(new CustomEvent('cag_worlds_updated'));
  return newName;
}

// ---------------------------------------------------------------- map IDs & world records

export interface AdminMapSummary {
  id: string;
  title: string;
  authorId: string;
  authorName: string;
  verified: boolean;
  worldRecordTimeMs?: number;
  worldRecordHolderId?: string;
  worldRecordHolderName?: string;
  petWorldRecordTimeMs?: number;
  petWorldRecordHolderId?: string;
  petWorldRecordHolderName?: string;
  petWorldRecordPetsLabel?: string;
}

export async function adminListMaps(maxCount = 250): Promise<AdminMapSummary[]> {
  if (!isCubioAdmin()) throw new Error('Only Cubio or Adrian_ can do this.');
  try {
    const snap = await getDocs(query(collection(db, 'maps'), limit(maxCount)));
    const rows: AdminMapSummary[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, any>;
      const wrMs = Number(data.worldRecordTimeMs || 0);
      const petMs = Number(data.petWorldRecordTimeMs || 0);
      return {
        id: d.id,
        title: String(data.title || 'Untitled Map'),
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || 'Creator'),
        verified: Boolean(data.verified),
        ...(Number.isFinite(wrMs) && wrMs > 0 ? { worldRecordTimeMs: wrMs } : {}),
        ...(data.worldRecordHolderId ? { worldRecordHolderId: String(data.worldRecordHolderId) } : {}),
        ...(data.worldRecordHolderName ? { worldRecordHolderName: String(data.worldRecordHolderName) } : {}),
        ...(Number.isFinite(petMs) && petMs > 0 ? { petWorldRecordTimeMs: petMs } : {}),
        ...(data.petWorldRecordHolderId ? { petWorldRecordHolderId: String(data.petWorldRecordHolderId) } : {}),
        ...(data.petWorldRecordHolderName ? { petWorldRecordHolderName: String(data.petWorldRecordHolderName) } : {}),
        ...(data.petWorldRecordPetsLabel ? { petWorldRecordPetsLabel: String(data.petWorldRecordPetsLabel) } : {}),
      };
    });
    rows.sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'maps');
    throw err;
  }
}

export async function adminRenameMapId(oldIdRaw: string, newIdRaw: string): Promise<string> {
  if (!isCubioAdmin()) throw new Error('Only Cubio or Adrian_ can do this.');
  const oldId = oldIdRaw.trim();
  const newId = newIdRaw.trim();

  if (!oldId) throw new Error('Select a map first.');
  if (!newId) throw new Error('Enter a new map ID.');
  if (oldId === newId) throw new Error('New ID must be different from the current ID.');
  if (newId.length > 160 || !/^[a-zA-Z0-9_.:-]+$/.test(newId)) {
    throw new Error('Map ID may only use letters, numbers, -, _, ., or : (max 160 chars).');
  }

  const oldRef = doc(db, 'maps', oldId);
  const newRef = doc(db, 'maps', newId);

  const [oldSnap, newSnap] = await Promise.all([getDoc(oldRef), getDoc(newRef)]);
  if (!oldSnap.exists()) throw new Error(`No map found with ID "${oldId}".`);
  if (newSnap.exists()) throw new Error(`A map already exists with ID "${newId}".`);

  const data = { ...(oldSnap.data() as Record<string, unknown>) };
  if ('id' in data) data.id = newId;

  await setDoc(newRef, data);
  await deleteDoc(oldRef);

  // Best-effort updates to owner account ownedMapIds, collab session, and Cubio showcase
  const authorId = String(data.authorId || '').trim();
  if (authorId) {
    await setDoc(
      doc(db, 'accounts', authorId),
      { ownedMapIds: arrayRemove(oldId) },
      { merge: true }
    ).catch(() => {});
    await setDoc(
      doc(db, 'accounts', authorId),
      { ownedMapIds: arrayUnion(newId) },
      { merge: true }
    ).catch(() => {});
  }

  try {
    const collabSnap = await getDoc(doc(db, 'map_collab', oldId));
    if (collabSnap.exists()) {
      const collabData = { ...(collabSnap.data() as Record<string, unknown>), mapId: newId };
      await setDoc(doc(db, 'map_collab', newId), collabData);
      await deleteDoc(doc(db, 'map_collab', oldId));
    }
  } catch {}

  try {
    const cubioSnap = await getDoc(doc(db, 'cubio', 'showcase'));
    if (cubioSnap.exists()) {
      const raw = cubioSnap.data().featuredMapIdsJson;
      if (typeof raw === 'string') {
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.includes(oldId)) {
          const updated = list.map((x: unknown) => (x === oldId ? newId : x));
          await updateDoc(doc(db, 'cubio', 'showcase'), {
            featuredMapIdsJson: JSON.stringify(updated),
          });
        }
      }
    }
  } catch {}

  invalidateMapsCloudCache();
  invalidateLeaderboardCache();
  window.dispatchEvent(new CustomEvent('cag_maps_updated'));
  return newId;
}

async function resolveHolderIdentity(rawName: string): Promise<{ id: string; name: string }> {
  const cleanName = rawName.trim().slice(0, 32);
  if (!cleanName) throw new Error('Enter a holder username.');
  try {
    const acc = await resolveAccountRecord(cleanName);
    if (acc) {
      return {
        id: String(acc.data.profileId || acc.id),
        name: String(acc.data.username || cleanName).slice(0, 32),
      };
    }
  } catch {}
  try {
    const snap = await getDocs(
      query(collection(db, 'profiles'), where('nameLower', '==', cleanName.toLowerCase()), limit(1))
    );
    if (!snap.empty) {
      const p = snap.docs[0];
      const d = p.data();
      return {
        id: String(d.id || p.id),
        name: String(d.name || cleanName).slice(0, 32),
      };
    }
  } catch {}
  return {
    id: `manual_${cleanName.toLowerCase().replace(/[^a-z0-9_.:-]/g, '_')}`.slice(0, 120),
    name: cleanName,
  };
}

export interface AdminRecordUpdateInput {
  worldRecord?:
    | { action: 'keep' }
    | { action: 'clear' }
    | { action: 'set'; holderName: string; timeMs: number };
  petWorldRecord?:
    | { action: 'keep' }
    | { action: 'clear' }
    | { action: 'set'; holderName: string; timeMs: number; petsLabel?: string };
  markVerified?: boolean;
}

export async function adminUpdateMapRecords(
  mapIdRaw: string,
  input: AdminRecordUpdateInput
): Promise<AdminMapSummary> {
  if (!isCubioAdmin()) throw new Error('Only Cubio or Adrian_ can do this.');
  const mapId = mapIdRaw.trim();
  const ref = doc(db, 'maps', mapId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error(`No map found with ID "${mapId}".`);

  const patch: Record<string, unknown> = {};
  const nowIso = new Date().toISOString();

  if (input.markVerified) {
    patch.verified = true;
  }

  if (input.worldRecord?.action === 'clear') {
    patch.worldRecordTimeMs = deleteField();
    patch.worldRecordHolderId = deleteField();
    patch.worldRecordHolderName = deleteField();
    patch.worldRecordSetAt = deleteField();
  } else if (input.worldRecord?.action === 'set') {
    const ms = Math.round(input.worldRecord.timeMs);
    if (!Number.isFinite(ms) || ms <= 0) {
      throw new Error('World Record time must be greater than 0 seconds.');
    }
    const holder = await resolveHolderIdentity(input.worldRecord.holderName);
    patch.worldRecordTimeMs = ms;
    patch.worldRecordHolderId = holder.id;
    patch.worldRecordHolderName = holder.name;
    patch.worldRecordSetAt = nowIso;
  }

  if (input.petWorldRecord?.action === 'clear') {
    patch.petWorldRecordTimeMs = deleteField();
    patch.petWorldRecordHolderId = deleteField();
    patch.petWorldRecordHolderName = deleteField();
    patch.petWorldRecordPetsLabel = deleteField();
    patch.petWorldRecordSetAt = deleteField();
  } else if (input.petWorldRecord?.action === 'set') {
    const ms = Math.round(input.petWorldRecord.timeMs);
    if (!Number.isFinite(ms) || ms <= 0) {
      throw new Error('Pet World Record time must be greater than 0 seconds.');
    }
    const holder = await resolveHolderIdentity(input.petWorldRecord.holderName);
    patch.petWorldRecordTimeMs = ms;
    patch.petWorldRecordHolderId = holder.id;
    patch.petWorldRecordHolderName = holder.name;
    patch.petWorldRecordSetAt = nowIso;
    const petsLabel = (input.petWorldRecord.petsLabel || '').trim().slice(0, 120);
    if (petsLabel) {
      patch.petWorldRecordPetsLabel = petsLabel;
    } else {
      patch.petWorldRecordPetsLabel = deleteField();
    }
  }

  if (Object.keys(patch).length > 0) {
    await updateDoc(ref, patch);
  }

  invalidateMapsCloudCache();
  invalidateLeaderboardCache();
  window.dispatchEvent(new CustomEvent('cag_maps_updated'));

  const updatedSnap = await getDoc(ref);
  const data = (updatedSnap.data() || {}) as Record<string, any>;
  const wrMs = Number(data.worldRecordTimeMs || 0);
  const petMs = Number(data.petWorldRecordTimeMs || 0);
  return {
    id: mapId,
    title: String(data.title || 'Untitled Map'),
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Creator'),
    verified: Boolean(data.verified),
    ...(Number.isFinite(wrMs) && wrMs > 0 ? { worldRecordTimeMs: wrMs } : {}),
    ...(data.worldRecordHolderId ? { worldRecordHolderId: String(data.worldRecordHolderId) } : {}),
    ...(data.worldRecordHolderName ? { worldRecordHolderName: String(data.worldRecordHolderName) } : {}),
    ...(Number.isFinite(petMs) && petMs > 0 ? { petWorldRecordTimeMs: petMs } : {}),
    ...(data.petWorldRecordHolderId ? { petWorldRecordHolderId: String(data.petWorldRecordHolderId) } : {}),
    ...(data.petWorldRecordHolderName ? { petWorldRecordHolderName: String(data.petWorldRecordHolderName) } : {}),
    ...(data.petWorldRecordPetsLabel ? { petWorldRecordPetsLabel: String(data.petWorldRecordPetsLabel) } : {}),
  };
}


