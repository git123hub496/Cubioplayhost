import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { queueClubCoins } from './clubsService';
import {
  OwnedPetInstance,
  PetDefinition,
  PetEggId,
  PetGiftRecord,
  PlayerPetWallet,
} from '../types';
import {
  DAILY_REWARD_SCHEDULE,
  DailyRewardStep,
  getAccountFreeStarterInfo,
  getEggById,
  getPetById,
  rollEggDrop,
} from './petCatalog';
import {
  getShopItemById,
  isShopExclusiveCosmetic,
  SHOP_COSMETIC_CATALOG,
} from './cosmeticShopService';
import { getMyProfile, lookupUserAvatarByUsername } from './profileService';
import { isCurrentUserCubio } from './cubioService';
import { getStoredAuthSession } from './authService';
import { getCurrentUsername } from './mapStorage';
import {
  CLIENT_WRITER_ID,
  clearWalletLocalDirty,
  getLastSyncedWalletWriter,
  isWalletLocalDirty,
  markWalletLocalDirty,
  nextMonotonicTimestamp,
  setLastSyncedWalletMeta,
} from './syncClientState';

const WALLET_KEY_PREFIX = 'cag_pet_wallet_v1_';
const MAX_EQUIPPED_PETS = 2;

// Authoritative in-memory wallet store & concurrency guards so cloud fetches never overwrite local actions
const walletMemoryCache = new Map<string, PlayerPetWallet>();
const mutationEpochByProfile = new Map<string, number>();
const removedInstanceIdsByProfile = new Map<string, Set<string>>();
const cloudWriteChainByProfile = new Map<string, Promise<{ ok: boolean; error?: string }>>();

function getMutationEpoch(profileId: string): number {
  return mutationEpochByProfile.get(profileId) || 0;
}

function bumpMutationEpoch(profileId: string): number {
  const next = getMutationEpoch(profileId) + 1;
  mutationEpochByProfile.set(profileId, next);
  return next;
}

function markInstanceRemoved(profileId: string, instanceId: string): void {
  let set = removedInstanceIdsByProfile.get(profileId);
  if (!set) {
    set = new Set<string>();
    removedInstanceIdsByProfile.set(profileId, set);
  }
  set.add(instanceId);
}

function getRemovedInstances(profileId: string): Set<string> {
  return removedInstanceIdsByProfile.get(profileId) || new Set<string>();
}

function getWalletStorageKey(profileId: string): string {
  return `${WALLET_KEY_PREFIX}${profileId || 'default'}`;
}

export function resolveActiveAccountUsername(usernameHint?: string): string {
  const profile = getMyProfile();
  const auth = getStoredAuthSession();
  const candidates = [
    usernameHint,
    profile.name,
    auth?.username,
    getCurrentUsername(),
  ]
    .map((s) => (s || '').trim())
    .filter(Boolean);

  for (const name of candidates) {
    if (getAccountFreeStarterInfo(name).eligible) {
      return name;
    }
  }
  return candidates[0] || 'Player';
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createInstanceId(): string {
  return `pet_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyWallet(): PlayerPetWallet {
  return {
    coins: 0,
    ownedPets: [],
    equippedPetIds: [],
    lastDailyRewardDay: '',
    lastDailyRewardAt: '',
    dailyStreak: 0,
    starterClaimedIds: [],
    starterChoiceCompleted: false,
    unlockedCosmetics: [],
    walletUpdatedAt: '',
    updatedAt: '',
  };
}

function walletHasProgress(w: PlayerPetWallet): boolean {
  return (
    w.coins > 0 ||
    w.ownedPets.length > 0 ||
    w.equippedPetIds.length > 0 ||
    Boolean(w.lastDailyRewardDay) ||
    w.dailyStreak > 0 ||
    w.starterChoiceCompleted ||
    w.starterClaimedIds.length > 0 ||
    (Array.isArray(w.unlockedCosmetics) && w.unlockedCosmetics.length > 0)
  );
}

function sanitizeWallet(raw: Partial<PlayerPetWallet> | null | undefined): PlayerPetWallet {
  const base = createEmptyWallet();
  if (!raw || typeof raw !== 'object') return base;
  const ownedPets: OwnedPetInstance[] = Array.isArray(raw.ownedPets)
    ? raw.ownedPets
        .filter((p) => p && typeof p.petId === 'string' && Boolean(getPetById(p.petId)))
        .map((p, idx) => ({
          instanceId: String(p.instanceId || `legacy_${idx}_${p.petId}`),
          petId: String(p.petId),
          acquiredAt: String(p.acquiredAt || ''),
          source:
            p.source === 'starter' ||
            p.source === 'gift' ||
            p.source === 'cubio_grant' ||
            p.source === 'shacks' ||
            p.source === 'market'
              ? p.source
              : 'egg',
          ...(p.giftedBy ? { giftedBy: String(p.giftedBy) } : {}),
        }))
    : [];

  const ownedInstanceIds = new Set(ownedPets.map((p) => p.instanceId));
  const equippedPetIds = Array.isArray(raw.equippedPetIds)
    ? Array.from(
        new Set(
          raw.equippedPetIds
            .map((id) => String(id))
            .filter((id) => ownedInstanceIds.has(id))
        )
      ).slice(0, MAX_EQUIPPED_PETS)
    : [];

  const resolvedUpdatedAt = String(raw.updatedAt || '');
  return {
    coins: Math.max(0, Math.floor(Number(raw.coins || 0))),
    ownedPets,
    equippedPetIds,
    lastDailyRewardDay: String(raw.lastDailyRewardDay || ''),
    lastDailyRewardAt: String(raw.lastDailyRewardAt || ''),
    dailyStreak: Math.max(0, Math.floor(Number(raw.dailyStreak || 0))),
    starterClaimedIds: Array.isArray(raw.starterClaimedIds)
      ? Array.from(new Set(raw.starterClaimedIds.map((x) => String(x)).filter(Boolean)))
      : [],
    starterChoiceCompleted: Boolean(raw.starterChoiceCompleted),
    unlockedCosmetics: Array.isArray(raw.unlockedCosmetics)
      ? Array.from(new Set(raw.unlockedCosmetics.map((x) => String(x)).filter(Boolean)))
      : [],
    walletUpdatedAt: String(raw.walletUpdatedAt || resolvedUpdatedAt),
    updatedAt: resolvedUpdatedAt,
  };
}

function writeWalletToStorageSafe(profileId: string, serialized: string): void {
  const key = getWalletStorageKey(profileId);
  try {
    localStorage.setItem(key, serialized);
  } catch {
    // Evict large disposable explore cache if localStorage quota is tight and retry
    try {
      localStorage.removeItem('cag_cached_explore_maps');
      localStorage.setItem(key, serialized);
    } catch {}
  }
}

function saveWalletLocally(
  profileId: string,
  wallet: PlayerPetWallet,
  incrementEpoch = true
): void {
  const normalized = sanitizeWallet(wallet);
  if (incrementEpoch) {
    bumpMutationEpoch(profileId);
    markWalletLocalDirty(profileId);
  }
  walletMemoryCache.set(profileId, normalized);
  writeWalletToStorageSafe(profileId, JSON.stringify(normalized));
  try {
    window.dispatchEvent(new CustomEvent('cag_wallet_update'));
  } catch {}
}

let cloudSaveTimer: number | null = null;

function scheduleWalletCloudSync(profileId: string, wallet: PlayerPetWallet): void {
  if (!profileId || profileId.startsWith('loc_') || getMyProfile().isLocalAccount) return;
  if (cloudSaveTimer !== null) {
    window.clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
  }
  cloudSaveTimer = window.setTimeout(() => {
    cloudSaveTimer = null;
    persistWalletToCloud(profileId, wallet).catch(() => {});
  }, 150);
}

export function persistWalletToCloud(
  profileId: string,
  wallet: PlayerPetWallet
): Promise<{ ok: boolean; error?: string }> {
  if (!profileId) return Promise.resolve({ ok: false, error: 'Missing profile ID.' });
  if (profileId.startsWith('loc_') || getMyProfile().isLocalAccount) {
    return Promise.resolve({ ok: true });
  }
  if (cloudSaveTimer !== null) {
    window.clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
  }

  const normalized = sanitizeWallet(wallet);
  const prevChain = cloudWriteChainByProfile.get(profileId) || Promise.resolve({ ok: true });

  const nextChain = prevChain
    .catch(() => ({ ok: false }))
    .then(async (): Promise<{ ok: boolean; error?: string }> => {
      const targetEpoch = getMutationEpoch(profileId);
      const latest = walletMemoryCache.get(profileId) || normalized;
      const walletUpdatedAt =
        latest.walletUpdatedAt || latest.updatedAt || new Date().toISOString();
      const path = `profiles/${profileId}`;
      try {
        // Persist ONLY wallet/pet fields so wallet writes NEVER overwrite avatarJson/name from stale device cache
        await setDoc(
          doc(db, 'profiles', profileId),
          {
            id: profileId,
            coins: latest.coins,
            petsJson: JSON.stringify(latest.ownedPets),
            equippedPetIdsJson: JSON.stringify(latest.equippedPetIds),
            lastDailyRewardDay: latest.lastDailyRewardDay,
            lastDailyRewardAt: latest.lastDailyRewardAt,
            dailyStreak: latest.dailyStreak,
            starterClaimedIdsJson: JSON.stringify(latest.starterClaimedIds),
            starterChoiceCompleted: latest.starterChoiceCompleted,
            unlockedCosmeticsJson: JSON.stringify(latest.unlockedCosmetics || []),
            walletUpdatedAt,
            walletWriterId: CLIENT_WRITER_ID,
            updatedAt: latest.updatedAt || walletUpdatedAt,
          },
          { merge: true }
        );
        if (getMutationEpoch(profileId) === targetEpoch) {
          clearWalletLocalDirty(profileId);
          setLastSyncedWalletMeta(
            profileId,
            Date.parse(walletUpdatedAt) || Date.now(),
            CLIENT_WRITER_ID
          );
        }
        return { ok: true };
      } catch (err) {
        const info = handleFirestoreError(err, OperationType.UPDATE, path);
        return { ok: false, error: info.error || 'Could not sync pets to cloud.' };
      }
    });

  cloudWriteChainByProfile.set(profileId, nextChain);
  return nextChain;
}

export function getPetWallet(): PlayerPetWallet {
  const profile = getMyProfile();
  let storageWallet = createEmptyWallet();
  let hasStorage = false;
  try {
    const raw = localStorage.getItem(getWalletStorageKey(profile.id));
    if (raw) {
      storageWallet = sanitizeWallet(JSON.parse(raw));
      hasStorage = true;
    }
  } catch {}

  const memWallet = walletMemoryCache.get(profile.id);
  let wallet: PlayerPetWallet;
  if (memWallet && hasStorage) {
    const memTime = Date.parse(memWallet.updatedAt || '') || 0;
    const storageTime = Date.parse(storageWallet.updatedAt || '') || 0;
    wallet = storageTime > memTime ? storageWallet : memWallet;
  } else if (memWallet) {
    wallet = memWallet;
  } else {
    wallet = storageWallet;
  }

  walletMemoryCache.set(profile.id, wallet);

  // Automatically ensure fixed 3-pet account starter packs (Sebby, Dominic)
  const activeName = resolveActiveAccountUsername();
  const starterInfo = getAccountFreeStarterInfo(activeName);
  if (starterInfo.eligible && starterInfo.fixedPetIds.length > 0) {
    let changed = false;
    const claimedSet = new Set(wallet.starterClaimedIds);
    const updatedPets = [...wallet.ownedPets];

    for (const petId of starterInfo.fixedPetIds) {
      const claimKey = `${starterInfo.accountType}:${petId}`;
      const deterministicId = `starter_${starterInfo.accountType}_${petId}`;
      const alreadyHasPet = updatedPets.some(
        (p) => p.instanceId === deterministicId || (p.source === 'starter' && p.petId === petId)
      );
      if (!claimedSet.has(claimKey) && !alreadyHasPet && getPetById(petId)) {
        claimedSet.add(claimKey);
        updatedPets.push({
          instanceId: deterministicId,
          petId,
          acquiredAt: new Date().toISOString(),
          source: 'starter',
        });
        changed = true;
      } else if (!claimedSet.has(claimKey) && alreadyHasPet) {
        claimedSet.add(claimKey);
        changed = true;
      }
    }

    if (changed) {
      wallet = {
        ...wallet,
        ownedPets: updatedPets,
        starterClaimedIds: Array.from(claimedSet),
        starterChoiceCompleted: true,
        updatedAt: new Date().toISOString(),
      };
      saveWalletLocally(profile.id, wallet, true);
      scheduleWalletCloudSync(profile.id, wallet);
    }
  }

  return wallet;
}

export function subscribePetWallet(callback: (wallet: PlayerPetWallet) => void): () => void {
  const handler = () => {
    callback(getPetWallet());
  };
  window.addEventListener('cag_wallet_update', handler);
  window.addEventListener('cag_profile_update', handler);
  window.addEventListener('cag_auth_changed', handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener('cag_wallet_update', handler);
    window.removeEventListener('cag_profile_update', handler);
    window.removeEventListener('cag_auth_changed', handler);
    window.removeEventListener('storage', handler);
  };
}

function parseCloudWalletFromDocData(data: Record<string, any>): {
  wallet: PlayerPetWallet;
  cloudWalletUpdatedAt: string;
  cloudWriterId: string;
} {
  let cloudPets: OwnedPetInstance[] = [];
  if (typeof data.petsJson === 'string' && data.petsJson) {
    try {
      const parsed = JSON.parse(data.petsJson);
      if (Array.isArray(parsed)) cloudPets = parsed;
    } catch {}
  }
  let cloudEquipped: string[] = [];
  if (typeof data.equippedPetIdsJson === 'string' && data.equippedPetIdsJson) {
    try {
      const parsed = JSON.parse(data.equippedPetIdsJson);
      if (Array.isArray(parsed)) cloudEquipped = parsed;
    } catch {}
  }
  let cloudStarterClaimed: string[] = [];
  if (typeof data.starterClaimedIdsJson === 'string' && data.starterClaimedIdsJson) {
    try {
      const parsed = JSON.parse(data.starterClaimedIdsJson);
      if (Array.isArray(parsed)) cloudStarterClaimed = parsed;
    } catch {}
  }
  let cloudUnlockedCosmetics: string[] = [];
  if (typeof data.unlockedCosmeticsJson === 'string' && data.unlockedCosmeticsJson) {
    try {
      const parsed = JSON.parse(data.unlockedCosmeticsJson);
      if (Array.isArray(parsed)) cloudUnlockedCosmetics = parsed;
    } catch {}
  }

  const cloudWalletUpdatedAt = String(data.walletUpdatedAt || data.updatedAt || '');
  const cloudWriterId = String(data.walletWriterId || '');

  const wallet = sanitizeWallet({
    coins: Math.max(0, Math.floor(Number(data.coins || 0))),
    ownedPets: cloudPets,
    equippedPetIds: cloudEquipped,
    lastDailyRewardDay: String(data.lastDailyRewardDay || ''),
    lastDailyRewardAt: String(data.lastDailyRewardAt || ''),
    dailyStreak: Math.max(0, Math.floor(Number(data.dailyStreak || 0))),
    starterClaimedIds: cloudStarterClaimed,
    starterChoiceCompleted: Boolean(data.starterChoiceCompleted),
    unlockedCosmetics: cloudUnlockedCosmetics,
    walletUpdatedAt: cloudWalletUpdatedAt,
    updatedAt: String(data.updatedAt || cloudWalletUpdatedAt),
  });

  return { wallet, cloudWalletUpdatedAt, cloudWriterId };
}

function walletsContentDiffer(a: PlayerPetWallet, b: PlayerPetWallet): boolean {
  if (a.coins !== b.coins) return true;
  if (a.equippedPetIds.join(',') !== b.equippedPetIds.join(',')) return true;
  if (a.ownedPets.length !== b.ownedPets.length) return true;
  if (a.lastDailyRewardDay !== b.lastDailyRewardDay) return true;
  if (a.dailyStreak !== b.dailyStreak) return true;
  if (a.starterChoiceCompleted !== b.starterChoiceCompleted) return true;
  if ((a.unlockedCosmetics || []).length !== (b.unlockedCosmetics || []).length) return true;
  const aPets = a.ownedPets.map((p) => `${p.instanceId}:${p.petId}`).join('|');
  const bPets = b.ownedPets.map((p) => `${p.instanceId}:${p.petId}`).join('|');
  return aPets !== bPets;
}

export function applyCloudSnapshotToWallet(
  profileId: string,
  data: Record<string, any>
): { adopted: boolean; wallet: PlayerPetWallet } {
  const currentProfile = getMyProfile();
  if (!profileId || currentProfile.id !== profileId) {
    return { adopted: false, wallet: getPetWallet() };
  }
  const freshLocal = getPetWallet();
  const { wallet: cloudWallet, cloudWalletUpdatedAt, cloudWriterId } =
    parseCloudWalletFromDocData(data);

  const localHas = walletHasProgress(freshLocal);
  const cloudHas = walletHasProgress(cloudWallet);
  const localDirty = isWalletLocalDirty(profileId);
  const localTime = Date.parse(freshLocal.walletUpdatedAt || freshLocal.updatedAt || '') || 0;
  const cloudTime = Date.parse(cloudWalletUpdatedAt) || 0;
  const lastWriter = getLastSyncedWalletWriter(profileId);
  const differs = walletsContentDiffer(freshLocal, cloudWallet);

  const remoteWriterUpdated =
    Boolean(cloudWriterId) &&
    cloudWriterId !== CLIENT_WRITER_ID &&
    cloudWriterId !== lastWriter;

  const shouldAdoptCloud =
    (!localHas && cloudHas) ||
    (cloudHas &&
      ((!localDirty &&
        (cloudTime > localTime || (remoteWriterUpdated && differs))) ||
        cloudTime > localTime + 1500));

  if (shouldAdoptCloud) {
    saveWalletLocally(profileId, cloudWallet, false);
    clearWalletLocalDirty(profileId);
    setLastSyncedWalletMeta(profileId, cloudTime || Date.now(), cloudWriterId || undefined);
    return { adopted: true, wallet: getPetWallet() };
  }

  return { adopted: false, wallet: freshLocal };
}

export async function syncPetWalletFromCloud(): Promise<PlayerPetWallet> {
  const profile = getMyProfile();
  const startEpoch = getMutationEpoch(profile.id);
  const initialLocal = getPetWallet();
  if (profile.isLocalAccount || profile.id.startsWith('loc_')) {
    return initialLocal;
  }

  try {
    const snap = await getDoc(doc(db, 'profiles', profile.id));
    const freshLocal = getPetWallet();

    // If the user mutated their wallet while the read was in flight, never overwrite it — push it instead
    if (getMutationEpoch(profile.id) !== startEpoch) {
      if (walletHasProgress(freshLocal)) {
        await persistWalletToCloud(profile.id, freshLocal);
      }
      return getPetWallet();
    }

    if (!snap.exists()) {
      if (walletHasProgress(freshLocal)) {
        await persistWalletToCloud(profile.id, freshLocal);
      }
      return freshLocal;
    }

    const data = snap.data();
    const { wallet: cloudWallet, cloudWalletUpdatedAt, cloudWriterId } =
      parseCloudWalletFromDocData(data);

    const localHas = walletHasProgress(freshLocal);
    const cloudHas = walletHasProgress(cloudWallet);
    const localDirty = isWalletLocalDirty(profile.id);
    const localTime = Date.parse(freshLocal.walletUpdatedAt || freshLocal.updatedAt || '') || 0;
    const cloudTime = Date.parse(cloudWalletUpdatedAt) || 0;

    if (!localHas && cloudHas) {
      saveWalletLocally(profile.id, cloudWallet, false);
      clearWalletLocalDirty(profile.id);
      setLastSyncedWalletMeta(profile.id, cloudTime || Date.now(), cloudWriterId || undefined);
      return getPetWallet();
    }

    if (localHas && !cloudHas) {
      await persistWalletToCloud(profile.id, freshLocal);
      return freshLocal;
    }

    if (!localDirty) {
      // No un-pushed local edits -> cloud state is authoritative when newer or written by another device
      const res = applyCloudSnapshotToWallet(profile.id, data);
      if (res.adopted) {
        return res.wallet;
      }
      // If cloud had an older doc missing wallet fields while local has progress & cloud matches
      if (localTime > cloudTime && walletsContentDiffer(freshLocal, cloudWallet)) {
        await persistWalletToCloud(profile.id, freshLocal);
      }
      return getPetWallet();
    }

    // Local has un-pushed offline mutations
    if (cloudTime > localTime) {
      saveWalletLocally(profile.id, cloudWallet, false);
      clearWalletLocalDirty(profile.id);
      setLastSyncedWalletMeta(profile.id, cloudTime || Date.now(), cloudWriterId || undefined);
      return getPetWallet();
    }

    const removedSet = getRemovedInstances(profile.id);
    const mergedByInstance = new Map<string, OwnedPetInstance>();
    for (const p of freshLocal.ownedPets) {
      if (p?.instanceId) mergedByInstance.set(p.instanceId, p);
    }
    for (const p of cloudWallet.ownedPets) {
      if (
        p?.instanceId &&
        !mergedByInstance.has(p.instanceId) &&
        !removedSet.has(p.instanceId)
      ) {
        mergedByInstance.set(p.instanceId, p);
      }
    }

    const mergedUpdated = nextMonotonicTimestamp(
      localTime >= cloudTime ? freshLocal.walletUpdatedAt || freshLocal.updatedAt : cloudWalletUpdatedAt
    );

    const merged = sanitizeWallet({
      coins: freshLocal.coins,
      ownedPets: Array.from(mergedByInstance.values()),
      equippedPetIds: freshLocal.equippedPetIds,
      lastDailyRewardDay:
        freshLocal.lastDailyRewardDay || cloudWallet.lastDailyRewardDay,
      lastDailyRewardAt:
        freshLocal.lastDailyRewardAt || cloudWallet.lastDailyRewardAt,
      dailyStreak: Math.max(freshLocal.dailyStreak, cloudWallet.dailyStreak),
      starterClaimedIds: Array.from(
        new Set([...freshLocal.starterClaimedIds, ...cloudWallet.starterClaimedIds])
      ),
      starterChoiceCompleted:
        freshLocal.starterChoiceCompleted || cloudWallet.starterChoiceCompleted,
      unlockedCosmetics: Array.from(
        new Set([
          ...(freshLocal.unlockedCosmetics || []),
          ...(cloudWallet.unlockedCosmetics || []),
        ])
      ),
      walletUpdatedAt: mergedUpdated,
      updatedAt: mergedUpdated,
    });

    if (getMutationEpoch(profile.id) !== startEpoch) {
      return getPetWallet();
    }

    saveWalletLocally(profile.id, merged, false);
    if (walletsContentDiffer(merged, cloudWallet)) {
      await persistWalletToCloud(profile.id, merged);
    } else {
      clearWalletLocalDirty(profile.id);
    }

    return getPetWallet();
  } catch {
    return initialLocal;
  }
}

export const SHACKS_ALLOWED_USERNAMES = [
  'adrian_',
  'elizabeth',
  'cubio',
  'dominicr',
  'sebby',
] as const;

export function isShacksAuthorized(usernameHint?: string): boolean {
  const profile = getMyProfile();
  const auth = getStoredAuthSession();
  const hintClean = (usernameHint || '').trim().toLowerCase();
  const isDefaultPlaceholder =
    !hintClean || hintClean === 'white square' || hintClean === 'player';

  const primary = !isDefaultPlaceholder
    ? hintClean
    : (auth?.username || profile.name || getCurrentUsername() || '')
        .trim()
        .toLowerCase();

  return (SHACKS_ALLOWED_USERNAMES as readonly string[]).includes(primary);
}

export function addCoinsToWallet(amount: number): PlayerPetWallet {
  const delta = Math.floor(amount);
  const profile = getMyProfile();
  const current = getPetWallet();
  if (delta <= 0) return current;
  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const next: PlayerPetWallet = {
    ...current,
    coins: current.coins + delta,
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };
  saveWalletLocally(profile.id, next, true);
  scheduleWalletCloudSync(profile.id, next);
  queueClubCoins(delta);
  return next;
}

export function addCoinsImmediate(amount: number): {
  wallet: PlayerPetWallet;
  cloudSyncPromise?: Promise<{ ok: boolean; error?: string }>;
} {
  const delta = Math.floor(amount);
  const profile = getMyProfile();
  const current = getPetWallet();
  if (delta <= 0) return { wallet: current };
  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const next: PlayerPetWallet = {
    ...current,
    coins: current.coins + delta,
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };
  saveWalletLocally(profile.id, next, true);
  queueClubCoins(delta);
  const cloudSyncPromise = persistWalletToCloud(profile.id, next);
  return { wallet: next, cloudSyncPromise };
}

export function claimFreePetsFromShacks(petIds: string[]): {
  ok: boolean;
  error?: string;
  claimedPets: PetDefinition[];
  wallet: PlayerPetWallet;
  cloudSyncPromise?: Promise<{ ok: boolean; error?: string }>;
} {
  const profile = getMyProfile();
  const current = getPetWallet();
  const defs = petIds
    .map((id) => getPetById(id))
    .filter((d): d is PetDefinition => Boolean(d));

  if (defs.length === 0) {
    return {
      ok: false,
      error: 'No valid pets selected.',
      claimedPets: [],
      wallet: current,
    };
  }

  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const newInstances: OwnedPetInstance[] = defs.map((def, idx) => ({
    instanceId: `${createInstanceId()}_${idx}`,
    petId: def.id,
    acquiredAt: nowIso,
    source: 'shacks',
  }));

  const next: PlayerPetWallet = {
    ...current,
    ownedPets: [...newInstances, ...current.ownedPets],
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };

  saveWalletLocally(profile.id, next, true);
  const cloudSyncPromise = persistWalletToCloud(profile.id, next);
  return {
    ok: true,
    claimedPets: defs,
    wallet: next,
    cloudSyncPromise,
  };
}

export function getEquippedPetInstances(): {
  instance: OwnedPetInstance;
  definition: PetDefinition;
}[] {
  const wallet = getPetWallet();
  const byInstance = new Map(wallet.ownedPets.map((p) => [p.instanceId, p]));
  const result: { instance: OwnedPetInstance; definition: PetDefinition }[] = [];
  for (const instId of wallet.equippedPetIds.slice(0, MAX_EQUIPPED_PETS)) {
    const inst = byInstance.get(instId);
    if (!inst) continue;
    const def = getPetById(inst.petId);
    if (!def) continue;
    result.push({ instance: inst, definition: def });
  }
  return result;
}

export function toggleEquipPet(instanceId: string): {
  wallet: PlayerPetWallet;
  error?: string;
  cloudSyncPromise?: Promise<{ ok: boolean; error?: string }>;
} {
  const profile = getMyProfile();
  const current = getPetWallet();
  const owns = current.ownedPets.some((p) => p.instanceId === instanceId);
  if (!owns) {
    return { wallet: current, error: 'Pet not found in storage.' };
  }

  const isEquipped = current.equippedPetIds.includes(instanceId);
  let nextEquipped: string[];
  if (isEquipped) {
    nextEquipped = current.equippedPetIds.filter((id) => id !== instanceId);
  } else {
    if (current.equippedPetIds.length >= MAX_EQUIPPED_PETS) {
      return {
        wallet: current,
        error: 'You can only equip up to 2 pets at a time. Unequip one first.',
      };
    }
    nextEquipped = [...current.equippedPetIds, instanceId];
  }

  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const next: PlayerPetWallet = {
    ...current,
    equippedPetIds: nextEquipped,
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };
  saveWalletLocally(profile.id, next, true);
  const cloudSyncPromise = persistWalletToCloud(profile.id, next);
  return { wallet: next, cloudSyncPromise };
}

export function buyAndHatchEgg(eggId: PetEggId): {
  ok: boolean;
  error?: string;
  hatchedPet?: PetDefinition;
  instance?: OwnedPetInstance;
  wallet: PlayerPetWallet;
  cloudSyncPromise?: Promise<{ ok: boolean; error?: string }>;
} {
  const profile = getMyProfile();
  const current = getPetWallet();
  const egg = getEggById(eggId);
  if (!egg) {
    return { ok: false, error: 'Egg not found.', wallet: current };
  }
  if (current.coins < egg.cost) {
    return {
      ok: false,
      error: `Not enough coins. Need ${egg.cost - current.coins} more coins.`,
      wallet: current,
    };
  }

  const rolled = rollEggDrop(eggId);
  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const instance: OwnedPetInstance = {
    instanceId: createInstanceId(),
    petId: rolled.id,
    acquiredAt: nowIso,
    source: 'egg',
  };

  const next: PlayerPetWallet = {
    ...current,
    coins: current.coins - egg.cost,
    ownedPets: [instance, ...current.ownedPets],
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };
  saveWalletLocally(profile.id, next, true);
  const cloudSyncPromise = persistWalletToCloud(profile.id, next);
  return {
    ok: true,
    hatchedPet: rolled,
    instance,
    wallet: next,
    cloudSyncPromise,
  };
}

export function getDailyRewardStatus(): {
  canClaim: boolean;
  nextStreakDay: number;
  step: DailyRewardStep;
  currentStreak: number;
} {
  const wallet = getPetWallet();
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();
  const canClaim = wallet.lastDailyRewardDay !== today;

  let nextStreak = 1;
  if (!canClaim) {
    nextStreak = Math.max(1, ((wallet.dailyStreak - 1) % 7) + 1);
  } else if (wallet.lastDailyRewardDay === yesterday) {
    nextStreak = (wallet.dailyStreak % 7) + 1;
  } else {
    nextStreak = 1;
  }

  const step = DAILY_REWARD_SCHEDULE[nextStreak - 1] || DAILY_REWARD_SCHEDULE[0];
  return {
    canClaim,
    nextStreakDay: nextStreak,
    step,
    currentStreak: wallet.dailyStreak,
  };
}

export function claimDailyReward(): {
  ok: boolean;
  error?: string;
  coinsAwarded: number;
  hatchedBonusPet?: PetDefinition;
  bonusEggId?: PetEggId;
  streakDay: number;
  wallet: PlayerPetWallet;
  cloudSyncPromise?: Promise<{ ok: boolean; error?: string }>;
} {
  const profile = getMyProfile();
  const current = getPetWallet();
  const status = getDailyRewardStatus();
  if (!status.canClaim) {
    return {
      ok: false,
      error: 'Daily reward already claimed today. Come back tomorrow!',
      coinsAwarded: 0,
      streakDay: status.nextStreakDay,
      wallet: current,
    };
  }

  const today = getTodayDateString();
  let bonusPet: PetDefinition | undefined;
  const updatedPets = [...current.ownedPets];

  if (status.step.bonusEggId) {
    bonusPet = rollEggDrop(status.step.bonusEggId);
    updatedPets.unshift({
      instanceId: createInstanceId(),
      petId: bonusPet.id,
      acquiredAt: new Date().toISOString(),
      source: 'egg',
    });
  }

  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const next: PlayerPetWallet = {
    ...current,
    coins: current.coins + status.step.coins,
    ownedPets: updatedPets,
    lastDailyRewardDay: today,
    lastDailyRewardAt: nowIso,
    dailyStreak: status.nextStreakDay,
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };

  saveWalletLocally(profile.id, next, true);
  const cloudSyncPromise = persistWalletToCloud(profile.id, next);

  return {
    ok: true,
    coinsAwarded: status.step.coins,
    hatchedBonusPet: bonusPet,
    bonusEggId: status.step.bonusEggId,
    streakDay: status.nextStreakDay,
    wallet: next,
    cloudSyncPromise,
  };
}

export function claimCustomStarterPets(
  selectedPetIds: string[],
  usernameHint?: string
): {
  ok: boolean;
  error?: string;
  wallet: PlayerPetWallet;
  cloudSyncPromise?: Promise<{ ok: boolean; error?: string }>;
} {
  const profile = getMyProfile();
  const current = getPetWallet();
  const activeUsername = resolveActiveAccountUsername(usernameHint);
  const starterInfo = getAccountFreeStarterInfo(activeUsername);

  if (!starterInfo.eligible || starterInfo.allowCustomPickCount <= 0) {
    return {
      ok: false,
      error: 'Custom starter pet choice is not available on this account.',
      wallet: current,
    };
  }
  if (current.starterChoiceCompleted) {
    return {
      ok: false,
      error: 'You already claimed your 3 free starter pets!',
      wallet: current,
    };
  }

  const validIds = selectedPetIds.filter((id) => Boolean(getPetById(id)));
  if (validIds.length !== starterInfo.allowCustomPickCount) {
    return {
      ok: false,
      error: `Please select exactly ${starterInfo.allowCustomPickCount} free pets.`,
      wallet: current,
    };
  }

  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const newInstances: OwnedPetInstance[] = validIds.map((petId, idx) => ({
    instanceId: `${createInstanceId()}_${idx}`,
    petId,
    acquiredAt: nowIso,
    source: 'starter',
  }));

  const prefix = starterInfo.accountType || 'starter';
  const next: PlayerPetWallet = {
    ...current,
    ownedPets: [...newInstances, ...current.ownedPets],
    starterClaimedIds: [
      ...current.starterClaimedIds,
      ...validIds.map((id) => `${prefix}_pick:${id}`),
    ],
    starterChoiceCompleted: true,
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };

  saveWalletLocally(profile.id, next, true);
  const cloudSyncPromise = persistWalletToCloud(profile.id, next);
  return { ok: true, wallet: next, cloudSyncPromise };
}

export async function sendPlayerGift(params: {
  recipientUsername: string;
  coins: number;
  ownedInstanceIds: string[];
  message?: string;
}): Promise<{ ok: boolean; error?: string; wallet: PlayerPetWallet }> {
  const profile = getMyProfile();
  const current = getPetWallet();
  const targetName = params.recipientUsername.trim();
  const coinGift = Math.max(0, Math.floor(params.coins || 0));
  const instanceIds = Array.from(new Set(params.ownedInstanceIds || []));

  if (!targetName) {
    return { ok: false, error: 'Enter a recipient username.', wallet: current };
  }
  if (coinGift === 0 && instanceIds.length === 0) {
    return { ok: false, error: 'Choose coins or at least one pet to gift.', wallet: current };
  }

  const recipient = await lookupUserAvatarByUsername(targetName);
  if (!recipient) {
    return {
      ok: false,
      error: `Player "${targetName}" was not found. Make sure they have signed in at least once.`,
      wallet: current,
    };
  }
  if (recipient.id === profile.id || recipient.name.toLowerCase() === profile.name.toLowerCase()) {
    return {
      ok: false,
      error: 'You cannot send a regular player gift to yourself.',
      wallet: current,
    };
  }

  // Re-read wallet after async lookup so concurrent updates are preserved
  const fresh = getPetWallet();
  if (coinGift > fresh.coins) {
    return { ok: false, error: 'Not enough coins in your storage.', wallet: fresh };
  }

  const ownedMap = new Map(fresh.ownedPets.map((p) => [p.instanceId, p]));
  const transferPetIds: string[] = [];
  for (const instId of instanceIds) {
    const found = ownedMap.get(instId);
    if (!found) {
      return { ok: false, error: 'One of the selected pets is no longer in your storage.', wallet: fresh };
    }
    transferPetIds.push(found.petId);
  }

  const giftId = `gift_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const giftRecord: PetGiftRecord = {
    id: giftId,
    toUserId: recipient.id,
    toUsername: recipient.name,
    toUsernameLower: recipient.name.toLowerCase(),
    fromUserId: profile.id,
    fromUsername: profile.name,
    isCubioGrant: false,
    coins: coinGift,
    petIds: transferPetIds,
    message: (params.message || '').trim().slice(0, 140),
    claimed: false,
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'gifts', giftId), {
      ...giftRecord,
      petIdsJson: JSON.stringify(transferPetIds),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `gifts/${giftId}`);
    return { ok: false, error: 'Failed to send gift to cloud.', wallet: fresh };
  }

  const removedSet = new Set(instanceIds);
  instanceIds.forEach((id) => markInstanceRemoved(profile.id, id));
  const nowIso = nextMonotonicTimestamp(fresh.walletUpdatedAt || fresh.updatedAt);
  const next: PlayerPetWallet = {
    ...fresh,
    coins: fresh.coins - coinGift,
    ownedPets: fresh.ownedPets.filter((p) => !removedSet.has(p.instanceId)),
    equippedPetIds: fresh.equippedPetIds.filter((id) => !removedSet.has(id)),
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };
  saveWalletLocally(profile.id, next, true);
  await persistWalletToCloud(profile.id, next);

  return { ok: true, wallet: next };
}

export async function sendCubioGrantGift(params: {
  recipientUsername: string;
  coins: number;
  petIds: string[];
  message?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const profile = getMyProfile();
  if (!isCurrentUserCubio(profile.name)) {
    return { ok: false, error: 'Only the official Cubio account can issue Cubio Grants.' };
  }

  const targetName = params.recipientUsername.trim();
  const coinGrant = Math.max(0, Math.floor(params.coins || 0));
  const validPetIds = (params.petIds || []).filter((id) => Boolean(getPetById(id)));

  if (!targetName) {
    return { ok: false, error: 'Enter a recipient username.' };
  }
  if (coinGrant === 0 && validPetIds.length === 0) {
    return { ok: false, error: 'Choose coins or at least one pet to grant.' };
  }

  const recipient = await lookupUserAvatarByUsername(targetName);
  if (!recipient) {
    return {
      ok: false,
      error: `Player "${targetName}" was not found.`,
    };
  }

  const giftId = `cubio_grant_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const giftRecord: PetGiftRecord = {
    id: giftId,
    toUserId: recipient.id,
    toUsername: recipient.name,
    toUsernameLower: recipient.name.toLowerCase(),
    fromUserId: profile.id,
    fromUsername: 'Cubio',
    isCubioGrant: true,
    coins: coinGrant,
    petIds: validPetIds,
    message: (params.message || 'Official gift from Cubio!').trim().slice(0, 140),
    claimed: false,
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'gifts', giftId), {
      ...giftRecord,
      petIdsJson: JSON.stringify(validPetIds),
    });
    return { ok: true };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `gifts/${giftId}`);
    return { ok: false, error: 'Failed to send Cubio grant.' };
  }
}

function hydrateGiftDoc(id: string, data: Record<string, any>): PetGiftRecord {
  let petIds: string[] = [];
  if (typeof data.petIdsJson === 'string') {
    try {
      const parsed = JSON.parse(data.petIdsJson);
      if (Array.isArray(parsed)) petIds = parsed.map((x) => String(x));
    } catch {}
  } else if (Array.isArray(data.petIds)) {
    petIds = data.petIds.map((x: unknown) => String(x));
  }
  return {
    id: String(data.id || id),
    toUserId: String(data.toUserId || ''),
    toUsername: String(data.toUsername || ''),
    toUsernameLower: String(data.toUsernameLower || ''),
    fromUserId: String(data.fromUserId || ''),
    fromUsername: String(data.fromUsername || 'Player'),
    isCubioGrant: Boolean(data.isCubioGrant),
    coins: Math.max(0, Math.floor(Number(data.coins || 0))),
    petIds: petIds.filter((pid) => Boolean(getPetById(pid))),
    message: String(data.message || ''),
    claimed: Boolean(data.claimed),
    createdAt: String(data.createdAt || ''),
    claimedAt: data.claimedAt ? String(data.claimedAt) : undefined,
  };
}

export async function fetchPendingGifts(): Promise<PetGiftRecord[]> {
  const profile = getMyProfile();
  const byId = new Map<string, PetGiftRecord>();

  try {
    const qById = query(
      collection(db, 'gifts'),
      where('toUserId', '==', profile.id)
    );
    const snapById = await getDocs(qById);
    snapById.docs.forEach((d) => {
      const rec = hydrateGiftDoc(d.id, d.data());
      if (!rec.claimed) byId.set(rec.id, rec);
    });

    const cleanLower = profile.name.trim().toLowerCase();
    if (cleanLower && cleanLower !== 'player' && cleanLower !== 'white square') {
      const qByName = query(
        collection(db, 'gifts'),
        where('toUsernameLower', '==', cleanLower)
      );
      const snapByName = await getDocs(qByName);
      snapByName.docs.forEach((d) => {
        const rec = hydrateGiftDoc(d.id, d.data());
        if (!rec.claimed) byId.set(rec.id, rec);
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'gifts');
  }

  return Array.from(byId.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export async function claimGift(gift: PetGiftRecord): Promise<{
  ok: boolean;
  error?: string;
  wallet: PlayerPetWallet;
}> {
  const profile = getMyProfile();
  const current = getPetWallet();

  try {
    const ref = doc(db, 'gifts', gift.id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, error: 'Gift not found.', wallet: current };
    }
    const fresh = hydrateGiftDoc(snap.id, snap.data());
    if (fresh.claimed) {
      return { ok: false, error: 'This gift was already claimed.', wallet: current };
    }

    const claimedAt = new Date().toISOString();
    await setDoc(
      ref,
      {
        claimed: true,
        claimedAt,
      },
      { merge: true }
    );

    const grantedPets: OwnedPetInstance[] = fresh.petIds.map((petId, idx) => ({
      instanceId: `${createInstanceId()}_${idx}`,
      petId,
      acquiredAt: claimedAt,
      source: fresh.isCubioGrant ? 'cubio_grant' : 'gift',
      giftedBy: fresh.fromUsername,
    }));

    const latestWallet = getPetWallet();
    const nextIso = nextMonotonicTimestamp(latestWallet.walletUpdatedAt || latestWallet.updatedAt || claimedAt);
    const next: PlayerPetWallet = {
      ...latestWallet,
      coins: latestWallet.coins + fresh.coins,
      ownedPets: [...grantedPets, ...latestWallet.ownedPets],
      walletUpdatedAt: nextIso,
      updatedAt: nextIso,
    };

    saveWalletLocally(profile.id, next, true);
    await persistWalletToCloud(profile.id, next);
    return { ok: true, wallet: next };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `gifts/${gift.id}`);
    return { ok: false, error: 'Failed to claim gift.', wallet: getPetWallet() };
  }
}

export async function fetchPublicPlayerPetsSummary(
  profileId: string
): Promise<{
  coins: number;
  equippedPets: PetDefinition[];
  totalPets: number;
  unlockedCosmetics: string[];
}> {
  try {
    const snap = await getDoc(doc(db, 'profiles', profileId));
    if (!snap.exists()) {
      return { coins: 0, equippedPets: [], totalPets: 0, unlockedCosmetics: [] };
    }
    const data = snap.data();
    const coins = Math.max(0, Math.floor(Number(data.coins || 0)));
    let owned: OwnedPetInstance[] = [];
    let equippedIds: string[] = [];
    let unlockedCosmetics: string[] = [];
    if (typeof data.petsJson === 'string') {
      try {
        owned = JSON.parse(data.petsJson);
      } catch {}
    }
    if (typeof data.equippedPetIdsJson === 'string') {
      try {
        equippedIds = JSON.parse(data.equippedPetIdsJson);
      } catch {}
    }
    if (typeof data.unlockedCosmeticsJson === 'string' && data.unlockedCosmeticsJson) {
      try {
        const parsed = JSON.parse(data.unlockedCosmeticsJson);
        if (Array.isArray(parsed)) {
          unlockedCosmetics = parsed.map((x) => String(x)).filter(Boolean);
        }
      } catch {}
    }
    const byInst = new Map(owned.map((o) => [o.instanceId, o]));
    const equippedPets = equippedIds
      .map((id) => byInst.get(id))
      .filter((o): o is OwnedPetInstance => Boolean(o))
      .map((o) => getPetById(o.petId))
      .filter((p): p is PetDefinition => Boolean(p))
      .slice(0, MAX_EQUIPPED_PETS);
    return {
      coins,
      equippedPets,
      totalPets: owned.length,
      unlockedCosmetics,
    };
  } catch {
    return { coins: 0, equippedPets: [], totalPets: 0, unlockedCosmetics: [] };
  }
}

export function isCosmeticKeyUnlocked(
  kind: 'hat' | 'trail' | 'eye',
  key: string,
  wallet?: PlayerPetWallet
): boolean {
  const w = wallet || getPetWallet();
  const owned = w.unlockedCosmetics || [];
  const token = `${kind}:${key}`;
  if (kind === 'hat' && key === 'cubiomas2026') {
    if (owned.includes(token) || owned.includes('event_cubiomas_2026')) {
      return true;
    }
    try {
      if (getMyProfile().cubiomas2026Completed) return true;
      if (localStorage.getItem('cag_cubiomas_2026_completed') === '1') return true;
    } catch {}
    return false;
  }
  if (!isShopExclusiveCosmetic(kind, key)) return true;
  if (owned.includes(token)) return true;
  return SHOP_COSMETIC_CATALOG.some(
    (item) =>
      item.kind === kind &&
      item.cosmeticKey === key &&
      owned.includes(item.id)
  );
}

export async function grantCubiomas2026Rewards(): Promise<{
  ok: boolean;
  alreadyGrantedPet: boolean;
  alreadyGrantedHat: boolean;
  wallet: PlayerPetWallet;
}> {
  const profile = getMyProfile();
  const current = getPetWallet();
  const currentUnlocked = current.unlockedCosmetics || [];
  const hasHatAlready =
    currentUnlocked.includes('hat:cubiomas2026') ||
    currentUnlocked.includes('event_cubiomas_2026');
  const hasPetAlready = current.ownedPets.some((p) => p.petId === 'cubiomas_spirit');

  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const nextUnlocked = Array.from(
    new Set([...currentUnlocked, 'hat:cubiomas2026', 'event_cubiomas_2026'])
  );

  let nextOwned = [...current.ownedPets];
  let nextEquipped = [...current.equippedPetIds];
  if (!hasPetAlready) {
    const newInst: OwnedPetInstance = {
      instanceId: createInstanceId(),
      petId: 'cubiomas_spirit',
      acquiredAt: nowIso,
      source: 'cubio_grant',
      giftedBy: 'Cubio Clause',
    };
    nextOwned = [...nextOwned, newInst];
    if (nextEquipped.length < MAX_EQUIPPED_PETS) {
      nextEquipped = [...nextEquipped, newInst.instanceId];
    }
  }

  const nextWallet: PlayerPetWallet = {
    ...current,
    ownedPets: nextOwned,
    equippedPetIds: nextEquipped,
    unlockedCosmetics: nextUnlocked,
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };

  saveWalletLocally(profile.id, nextWallet, true);
  await persistWalletToCloud(profile.id, nextWallet);
  return {
    ok: true,
    alreadyGrantedPet: hasPetAlready,
    alreadyGrantedHat: hasHatAlready,
    wallet: nextWallet,
  };
}

export async function grantCubiofestReward(params: {
  coins?: number;
  petId?: string;
  cosmeticKind?: 'hat' | 'trail' | 'eye';
  cosmeticKey?: string;
  shopItemId?: string;
  sourceLabel?: string;
}): Promise<{
  ok: boolean;
  grantedPet?: PetDefinition;
  wallet: PlayerPetWallet;
}> {
  const profile = getMyProfile();
  const current = getPetWallet();
  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);

  const coinBonus = Math.max(0, Math.floor(params.coins || 0));
  const nextOwned = [...current.ownedPets];
  let grantedPet: PetDefinition | undefined;

  if (params.petId) {
    const def = getPetById(params.petId);
    if (def) {
      grantedPet = def;
      nextOwned.unshift({
        instanceId: createInstanceId(),
        petId: def.id,
        acquiredAt: nowIso,
        source: 'cubio_grant',
        giftedBy: params.sourceLabel || '12 Days of Cubiofest',
      });
    }
  }

  const cosmeticTokens = [...(current.unlockedCosmetics || [])];
  if (params.cosmeticKind && params.cosmeticKey) {
    cosmeticTokens.push(`${params.cosmeticKind}:${params.cosmeticKey}`);
  }
  if (params.shopItemId) {
    cosmeticTokens.push(params.shopItemId);
  }

  const nextWallet: PlayerPetWallet = {
    ...current,
    coins: current.coins + coinBonus,
    ownedPets: nextOwned,
    unlockedCosmetics: Array.from(new Set(cosmeticTokens)),
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };

  saveWalletLocally(profile.id, nextWallet, true);
  await persistWalletToCloud(profile.id, nextWallet);
  return {
    ok: true,
    grantedPet,
    wallet: nextWallet,
  };
}

export async function purchaseShopCosmetic(itemId: string): Promise<{
  ok: boolean;
  error?: string;
  wallet: PlayerPetWallet;
}> {
  const item = getShopItemById(itemId);
  const profile = getMyProfile();
  const current = getPetWallet();
  if (!item) {
    return { ok: false, error: 'Shop cosmetic not found.', wallet: current };
  }
  const token = `${item.kind}:${item.cosmeticKey}`;
  const currentUnlocked = current.unlockedCosmetics || [];
  if (currentUnlocked.includes(item.id) || currentUnlocked.includes(token)) {
    return { ok: false, error: 'You already own this cosmetic.', wallet: current };
  }
  if (current.coins < item.price) {
    return {
      ok: false,
      error: `Need ${item.price - current.coins} more coins.`,
      wallet: current,
    };
  }

  const nextUnlocked = Array.from(new Set([...currentUnlocked, item.id, token]));
  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const next: PlayerPetWallet = {
    ...current,
    coins: current.coins - item.price,
    unlockedCosmetics: nextUnlocked,
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };

  saveWalletLocally(profile.id, next, true);
  const syncRes = await persistWalletToCloud(profile.id, next);
  if (!syncRes.ok) {
    return {
      ok: true,
      error: syncRes.error,
      wallet: next,
    };
  }
  return { ok: true, wallet: next };
}

export function getPetSellBackValue(petId: string): number {
  const def = getPetById(petId);
  if (!def) return 0;
  const egg = getEggById(def.eggId);
  if (!egg || !Number.isFinite(egg.cost) || egg.cost <= 0) return 25;
  return Math.max(1, Math.floor(egg.cost * 0.75));
}

export function sellPetForRefund(instanceId: string): {
  ok: boolean;
  error?: string;
  refundCoins: number;
  petName?: string;
  wallet: PlayerPetWallet;
  cloudSyncPromise?: Promise<{ ok: boolean; error?: string }>;
} {
  const profile = getMyProfile();
  const current = getPetWallet();
  const target = current.ownedPets.find((p) => p.instanceId === instanceId);
  if (!target) {
    return {
      ok: false,
      error: 'Pet not found in your storage.',
      refundCoins: 0,
      wallet: current,
    };
  }

  const def = getPetById(target.petId);
  const refundCoins = getPetSellBackValue(target.petId);
  if (refundCoins <= 0) {
    return {
      ok: false,
      error: 'Unable to determine coin refund value.',
      refundCoins: 0,
      wallet: current,
    };
  }

  markInstanceRemoved(profile.id, instanceId);
  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const next: PlayerPetWallet = {
    ...current,
    coins: current.coins + refundCoins,
    ownedPets: current.ownedPets.filter((p) => p.instanceId !== instanceId),
    equippedPetIds: current.equippedPetIds.filter((id) => id !== instanceId),
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };

  saveWalletLocally(profile.id, next, true);
  const cloudSyncPromise = persistWalletToCloud(profile.id, next);
  return {
    ok: true,
    refundCoins,
    petName: def?.name || 'Pet',
    wallet: next,
    cloudSyncPromise,
  };
}

export function applyEscrowListingRemovalLocally(instanceId: string): {
  ok: boolean;
  removedPet?: OwnedPetInstance;
  wallet: PlayerPetWallet;
} {
  const profile = getMyProfile();
  const current = getPetWallet();
  const target = current.ownedPets.find((p) => p.instanceId === instanceId);
  if (!target) {
    return { ok: false, wallet: current };
  }
  markInstanceRemoved(profile.id, instanceId);
  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const next: PlayerPetWallet = {
    ...current,
    ownedPets: current.ownedPets.filter((p) => p.instanceId !== instanceId),
    equippedPetIds: current.equippedPetIds.filter((id) => id !== instanceId),
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };
  saveWalletLocally(profile.id, next, true);
  return { ok: true, removedPet: target, wallet: next };
}

export function applyEscrowUnlistRestoreLocally(pet: OwnedPetInstance): PlayerPetWallet {
  const profile = getMyProfile();
  const current = getPetWallet();
  const removedSet = getRemovedInstances(profile.id);
  removedSet.delete(pet.instanceId);
  const exists = current.ownedPets.some((p) => p.instanceId === pet.instanceId);
  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const next: PlayerPetWallet = {
    ...current,
    ownedPets: exists ? current.ownedPets : [pet, ...current.ownedPets],
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };
  saveWalletLocally(profile.id, next, true);
  return next;
}

export function applyMarketPurchaseLocally(
  price: number,
  acquiredPet: OwnedPetInstance
): PlayerPetWallet {
  const profile = getMyProfile();
  const current = getPetWallet();
  const removedSet = getRemovedInstances(profile.id);
  removedSet.delete(acquiredPet.instanceId);
  const exists = current.ownedPets.some((p) => p.instanceId === acquiredPet.instanceId);
  const nowIso = nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const next: PlayerPetWallet = {
    ...current,
    coins: Math.max(0, current.coins - Math.max(0, Math.floor(price))),
    ownedPets: exists ? current.ownedPets : [acquiredPet, ...current.ownedPets],
    walletUpdatedAt: nowIso,
    updatedAt: nowIso,
  };
  saveWalletLocally(profile.id, next, true);
  return next;
}

export function applyIncomingSaleCoinsLocally(
  newCloudCoins: number,
  cloudUpdatedAt?: string
): { wallet: PlayerPetWallet; coinDelta: number } {
  const profile = getMyProfile();
  const current = getPetWallet();
  const safeCloudCoins = Math.max(0, Math.floor(Number(newCloudCoins || 0)));
  if (safeCloudCoins <= current.coins) {
    return { wallet: current, coinDelta: 0 };
  }
  const coinDelta = safeCloudCoins - current.coins;
  const nextIso = cloudUpdatedAt || nextMonotonicTimestamp(current.walletUpdatedAt || current.updatedAt);
  const next: PlayerPetWallet = {
    ...current,
    coins: safeCloudCoins,
    walletUpdatedAt: nextIso,
    updatedAt: nextIso,
  };
  saveWalletLocally(profile.id, next, true);
  return { wallet: next, coinDelta };
}


