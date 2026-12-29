import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { PlayerProfile, AvatarConfig } from '../types';
import { getPartyPlayerId } from './partyService';
import {
  attachLocalSkinToAvatar,
  isValidCubeSkinDataUrl,
  saveLocalCubeSkin,
  stripLocalSkinFromAvatar,
} from './avatarStyle';
import { hydrateFeedFromCloudProfile } from './myFeedService';
import {
  CLIENT_WRITER_ID,
  clearAvatarLocalDirty,
  getLastSyncedAvatarWriter,
  isAvatarLocalDirty,
  markAvatarLocalDirty,
  nextMonotonicTimestamp,
  setLastSyncedAvatarMeta,
} from './syncClientState';

const PROFILE_STORAGE_KEY = 'cag_player_profile';
const AVATAR_STORAGE_KEY = 'cag_player_avatar';
const AUTH_STORAGE_KEY = 'cag_account_auth';
const CREATOR_ID_KEY = 'cag_my_creator_id';

const avatarMutationEpochByProfile = new Map<string, number>();

function getAvatarEpoch(profileId: string): number {
  return avatarMutationEpochByProfile.get(profileId) || 0;
}

export function beginLocalAvatarEdit(profileId?: string): string {
  const pid = profileId || resolvePersistentProfileId();
  avatarMutationEpochByProfile.set(pid, getAvatarEpoch(pid) + 1);
  markAvatarLocalDirty(pid);
  return nextMonotonicTimestamp(getStoredProfileAvatarUpdatedAt());
}

function getStoredProfileAvatarUpdatedAt(): string {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return String(parsed?.avatarUpdatedAt || parsed?.updatedAt || '');
    }
  } catch {}
  return '';
}

const DEFAULT_AVATAR: AvatarConfig = {
  name: 'Player',
  color: '#ffffff',
  eyeStyle: 'normal',
  hat: 'none',
  trail: 'none',
};

function normalizeNameDocId(name: string): string {
  const cleaned = name.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return cleaned || 'player';
}

function getStoredAvatarFallback(): AvatarConfig | null {
  try {
    const raw = localStorage.getItem(AVATAR_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return attachLocalSkinToAvatar({
          ...DEFAULT_AVATAR,
          ...parsed,
        });
      }
    }
  } catch {}
  return null;
}

function resolvePersistentProfileId(): string {
  try {
    const rawAuth = localStorage.getItem(AUTH_STORAGE_KEY);
    if (rawAuth) {
      const parsedAuth = JSON.parse(rawAuth);
      if (parsedAuth?.profileId && typeof parsedAuth.profileId === 'string') {
        return parsedAuth.profileId;
      }
    }
  } catch {}

  try {
    const rawProfile = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (rawProfile) {
      const parsed = JSON.parse(rawProfile);
      if (parsed?.id && typeof parsed.id === 'string') {
        return parsed.id;
      }
    }
  } catch {}

  try {
    const storedPartyId = localStorage.getItem('cag_party_player_id');
    if (storedPartyId) return storedPartyId;
    const storedCreatorId = localStorage.getItem(CREATOR_ID_KEY);
    if (storedCreatorId) return storedCreatorId;
  } catch {}

  const freshId = getPartyPlayerId();
  try {
    localStorage.setItem(CREATOR_ID_KEY, freshId);
    localStorage.setItem('cag_party_player_id', freshId);
  } catch {}
  return freshId;
}

function isStoredLocalAccountFlag(): boolean {
  try {
    const rawAuth = localStorage.getItem(AUTH_STORAGE_KEY);
    if (rawAuth) {
      const parsedAuth = JSON.parse(rawAuth);
      if (parsedAuth?.isLocal === true) return true;
      if (typeof parsedAuth?.profileId === 'string' && parsedAuth.profileId.startsWith('loc_')) return true;
    }
  } catch {}
  try {
    const rawProfile = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (rawProfile) {
      const parsedProfile = JSON.parse(rawProfile);
      if (parsedProfile?.isLocalAccount === true) return true;
      if (typeof parsedProfile?.id === 'string' && parsedProfile.id.startsWith('loc_')) return true;
    }
  } catch {}
  return false;
}

export function getMyProfile(): PlayerProfile {
  const myId = resolvePersistentProfileId();
  const storedAvatar = getStoredAvatarFallback();
  const authIsLocal = isStoredLocalAccountFlag();

  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const mergedAvatar: AvatarConfig = {
        ...DEFAULT_AVATAR,
        ...(parsed.avatar || {}),
        ...(storedAvatar || {}),
      };
      const resolvedName =
        String(parsed.name || mergedAvatar.name || 'Player').trim() || 'Player';
      const isLocal = Boolean(parsed.isLocalAccount || authIsLocal || myId.startsWith('loc_'));
      return {
        id: myId,
        name: resolvedName,
        avatar: attachLocalSkinToAvatar({
          ...mergedAvatar,
          name: mergedAvatar.name || resolvedName,
        }),
        isPublic: isLocal ? false : parsed.isPublic !== undefined ? Boolean(parsed.isPublic) : true,
        mapsCleared: Number(parsed.mapsCleared || 0),
        mapsCreated: Number(parsed.mapsCreated || 0),
        partiesPlayed: Number(parsed.partiesPlayed || 0),
        partiesWon: Number(parsed.partiesWon || 0),
        addonsCreated: Number(parsed.addonsCreated || 0),
        cubiomas2026Completed: Boolean(parsed.cubiomas2026Completed),
        ...(Array.isArray(parsed.cubiofestClaimedDays)
          ? {
              cubiofestClaimedDays: parsed.cubiofestClaimedDays
                .map((n: unknown) => Number(n))
                .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 12),
            }
          : {}),
        ...(Number.isInteger(Number(parsed.cubiofestClaimedYear)) &&
        Number(parsed.cubiofestClaimedYear) > 2000
          ? { cubiofestClaimedYear: Number(parsed.cubiofestClaimedYear) }
          : {}),
        ...(isLocal ? { isLocalAccount: true } : {}),
        avatarUpdatedAt: String(parsed.avatarUpdatedAt || parsed.updatedAt || ''),
        updatedAt: String(parsed.updatedAt || new Date().toISOString()),
      };
    }
  } catch {}

  const fallbackName = storedAvatar?.name?.trim() || 'Player';
  return {
    id: myId,
    name: fallbackName,
    avatar: attachLocalSkinToAvatar(
      storedAvatar
        ? { ...DEFAULT_AVATAR, ...storedAvatar, name: fallbackName }
        : { ...DEFAULT_AVATAR, name: fallbackName }
    ),
    isPublic: true,
    mapsCleared: 0,
    mapsCreated: 0,
    partiesPlayed: 0,
    partiesWon: 0,
    addonsCreated: 0,
    updatedAt: new Date().toISOString(),
  };
}

export async function saveMyProfile(
  updates: Partial<PlayerProfile>,
  avatarOverride?: AvatarConfig
): Promise<PlayerProfile> {
  const current = getMyProfile();
  const targetId = updates.id || current.id;
  const isAvatarChange =
    avatarOverride !== undefined ||
    updates.avatar !== undefined ||
    updates.name !== undefined ||
    !current.avatarUpdatedAt;

  const startEpoch = isAvatarChange
    ? (avatarMutationEpochByProfile.set(targetId, getAvatarEpoch(targetId) + 1),
      getAvatarEpoch(targetId))
    : getAvatarEpoch(targetId);
  if (isAvatarChange && !updates.isLocalAccount) {
    markAvatarLocalDirty(targetId);
  }

  const incomingAvatar = avatarOverride || updates.avatar;
  const hasExplicitSkinClear = Boolean(
    incomingAvatar &&
      Object.prototype.hasOwnProperty.call(incomingAvatar, 'customSkinImg') &&
      incomingAvatar.customSkinImg === undefined
  );
  const hasValidIncomingSkin = Boolean(
    incomingAvatar && isValidCubeSkinDataUrl(incomingAvatar.customSkinImg)
  );

  if (hasValidIncomingSkin && incomingAvatar) {
    saveLocalCubeSkin(incomingAvatar.customSkinImg);
  } else if (hasExplicitSkinClear) {
    saveLocalCubeSkin(undefined);
  }

  const rawNextAvatar: AvatarConfig = {
    ...DEFAULT_AVATAR,
    ...(incomingAvatar || current.avatar),
  };

  const resolvedName =
    (
      (updates.name !== undefined ? updates.name : undefined) ??
      (avatarOverride?.name?.trim() ? avatarOverride.name : undefined) ??
      current.name ??
      'Player'
    ).trim() || 'Player';

  const nextAvatar: AvatarConfig = hasExplicitSkinClear
    ? stripLocalSkinFromAvatar({ ...rawNextAvatar, name: resolvedName })
    : attachLocalSkinToAvatar({ ...rawNextAvatar, name: resolvedName });

  const isLocal = Boolean(
    updates.isLocalAccount === true ||
      (updates.isLocalAccount !== false &&
        (current.isLocalAccount ||
          isStoredLocalAccountFlag() ||
          targetId.startsWith('loc_')))
  );

  const nowIso = nextMonotonicTimestamp(current.updatedAt);
  const avatarUpdatedAt = isAvatarChange
    ? nextMonotonicTimestamp(current.avatarUpdatedAt || current.updatedAt)
    : current.avatarUpdatedAt || nowIso;

  const updated: PlayerProfile = {
    ...current,
    ...updates,
    id: targetId,
    name: resolvedName,
    avatar: nextAvatar,
    isPublic: isLocal
      ? false
      : updates.isPublic !== undefined
      ? Boolean(updates.isPublic)
      : current.isPublic,
    ...(isLocal ? { isLocalAccount: true } : { isLocalAccount: false }),
    avatarUpdatedAt,
    updatedAt: nowIso,
  };

  try {
    if (isValidCubeSkinDataUrl(updated.avatar.customSkinImg)) {
      saveLocalCubeSkin(updated.avatar.customSkinImg);
    } else if (hasExplicitSkinClear) {
      saveLocalCubeSkin(undefined);
    }
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      const strippedProfile = {
        ...updated,
        avatar: stripLocalSkinFromAvatar(updated.avatar),
      };
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(strippedProfile));
    }
    try {
      localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(updated.avatar));
    } catch {
      localStorage.setItem(
        AVATAR_STORAGE_KEY,
        JSON.stringify(stripLocalSkinFromAvatar(updated.avatar))
      );
    }
    localStorage.setItem(CREATOR_ID_KEY, updated.id);
    localStorage.setItem('cag_party_player_id', updated.id);
    window.dispatchEvent(new CustomEvent('cag_profile_update'));
  } catch {}

  if (isLocal) {
    clearAvatarLocalDirty(targetId);
    return updated;
  }

  const avatarJson = JSON.stringify(stripLocalSkinFromAvatar(updated.avatar));
  const path = `profiles/${updated.id}`;
  try {
    await setDoc(
      doc(db, 'profiles', updated.id),
      {
        id: updated.id,
        name: resolvedName,
        nameLower: resolvedName.toLowerCase(),
        avatarJson,
        isPublic: Boolean(updated.isPublic),
        mapsCleared: Number(updated.mapsCleared || 0),
        mapsCreated: Number(updated.mapsCreated || 0),
        partiesPlayed: Number(updated.partiesPlayed || 0),
        partiesWon: Number(updated.partiesWon || 0),
        addonsCreated: Number(updated.addonsCreated || 0),
        cubiomas2026Completed: Boolean(updated.cubiomas2026Completed),
        ...(Array.isArray(updated.cubiofestClaimedDays)
          ? {
              cubiofestClaimedDays: Array.from(
                new Set(
                  updated.cubiofestClaimedDays
                    .map((n) => Number(n))
                    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 12)
                )
              ).sort((a, b) => a - b),
            }
          : {}),
        ...(typeof updated.cubiofestClaimedYear === 'number' &&
        Number.isInteger(updated.cubiofestClaimedYear) &&
        updated.cubiofestClaimedYear > 2000
          ? { cubiofestClaimedYear: updated.cubiofestClaimedYear }
          : {}),
        ...(isAvatarChange
          ? {
              avatarUpdatedAt,
              avatarWriterId: CLIENT_WRITER_ID,
            }
          : {}),
        updatedAt: updated.updatedAt,
      },
      { merge: true }
    );

    // Also save avatar look under the user's account ID and username in Firestore
    await setDoc(
      doc(db, 'accounts', updated.id),
      {
        username: resolvedName,
        profileId: updated.id,
        avatarJson,
        ...(isAvatarChange
          ? {
              avatarUpdatedAt,
              avatarWriterId: CLIENT_WRITER_ID,
            }
          : {}),
        updatedAt: updated.updatedAt,
      },
      { merge: true }
    );

    const userDocId = normalizeNameDocId(resolvedName);
    if (
      userDocId &&
      userDocId !== updated.id &&
      userDocId !== 'player' &&
      userDocId !== 'white_square'
    ) {
      const nameAccRef = doc(db, 'accounts', userDocId);
      const nameAccSnap = await getDoc(nameAccRef);
      if (!nameAccSnap.exists() || nameAccSnap.data()?.profileId === updated.id) {
        await setDoc(
          nameAccRef,
          {
            username: resolvedName,
            profileId: updated.id,
            avatarJson,
            ...(isAvatarChange ? { avatarUpdatedAt, avatarWriterId: CLIENT_WRITER_ID } : {}),
            updatedAt: updated.updatedAt,
          },
          { merge: true }
        );
      }
    }

    if (isAvatarChange && getAvatarEpoch(targetId) === startEpoch) {
      clearAvatarLocalDirty(targetId);
      setLastSyncedAvatarMeta(
        targetId,
        Date.parse(avatarUpdatedAt) || Date.now(),
        CLIENT_WRITER_ID
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  return updated;
}

function hydrateProfileDoc(fallbackId: string, data: Record<string, any>): PlayerProfile {
  const resolvedId = String(data.id || fallbackId);
  const resolvedName = String(data.name || 'Player');
  if (data.isPublic === false) {
    return {
      id: resolvedId,
      name: resolvedName || 'Anonymous',
      avatar: { ...DEFAULT_AVATAR, name: resolvedName || 'Player' },
      isPublic: false,
      mapsCleared: 0,
      mapsCreated: 0,
      partiesPlayed: 0,
      partiesWon: 0,
      addonsCreated: 0,
      updatedAt: String(data.updatedAt || ''),
    };
  }

  let parsedAvatar: AvatarConfig = { ...DEFAULT_AVATAR, name: resolvedName };
  try {
    if (typeof data.avatarJson === 'string') {
      parsedAvatar = { ...DEFAULT_AVATAR, ...JSON.parse(data.avatarJson) };
    }
  } catch {}

  const isMascot =
    resolvedId.toLowerCase() === 'cubio' ||
    resolvedId.toLowerCase() === 'zubio' ||
    resolvedName.toLowerCase() === 'cubio' ||
    resolvedName.toLowerCase() === 'zubio';
  const normalizedHat = isMascot && parsedAvatar.hat === 'crown' ? 'none' : parsedAvatar.hat;

  return {
    id: resolvedId,
    name: resolvedName,
    avatar: { ...parsedAvatar, hat: normalizedHat, name: parsedAvatar.name || resolvedName },
    isPublic: true,
    mapsCleared: Number(data.mapsCleared || 0),
    mapsCreated: Number(data.mapsCreated || 0),
    partiesPlayed: Number(data.partiesPlayed || 0),
    partiesWon: Number(data.partiesWon || 0),
    addonsCreated: Number(data.addonsCreated || 0),
    cubiomas2026Completed: Boolean(data.cubiomas2026Completed),
    ...(Array.isArray(data.cubiofestClaimedDays)
      ? {
          cubiofestClaimedDays: data.cubiofestClaimedDays
            .map((n: unknown) => Number(n))
            .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 12),
        }
      : {}),
    ...(Number.isInteger(Number(data.cubiofestClaimedYear)) &&
    Number(data.cubiofestClaimedYear) > 2000
      ? { cubiofestClaimedYear: Number(data.cubiofestClaimedYear) }
      : {}),
    updatedAt: String(data.updatedAt || ''),
  };
}

export function getUserProfilePath(username: string): string {
  const clean = (username || '').trim();
  if (!clean) return '/';
  return `/user/${encodeURIComponent(clean)}`;
}

export async function fetchPublicProfile(
  profileId: string,
  fallbackName?: string
): Promise<PlayerProfile | null> {
  const cleanId = (profileId || '').trim();
  const cleanName = (fallbackName || '').trim();
  const isGenericId =
    !cleanId ||
    cleanId === 'unknown' ||
    cleanId === 'imported' ||
    cleanId === 'system' ||
    cleanId === 'builtin' ||
    cleanId === 'player';

  const path = `profiles/${cleanId || cleanName || 'lookup'}`;
  try {
    // 1. Direct lookup by profile ID
    if (!isGenericId) {
      const snap = await getDoc(doc(db, 'profiles', cleanId));
      if (snap.exists()) {
        return hydrateProfileDoc(cleanId, snap.data());
      }
    }

    // 2. Fallback lookup by creator name in profiles collection
    const isGenericName =
      !cleanName ||
      cleanName === 'Anonymous' ||
      cleanName === 'Community Creator' ||
      cleanName === 'Creator';

    if (!isGenericName) {
      const qLower = query(
        collection(db, 'profiles'),
        where('nameLower', '==', cleanName.toLowerCase())
      );
      const snapLower = await getDocs(qLower);
      if (!snapLower.empty) {
        const first = snapLower.docs[0];
        return hydrateProfileDoc(first.id, first.data());
      }

      const qExact = query(collection(db, 'profiles'), where('name', '==', cleanName));
      const snapExact = await getDocs(qExact);
      if (!snapExact.empty) {
        const first = snapExact.docs[0];
        return hydrateProfileDoc(first.id, first.data());
      }

      // 3. Fallback lookup in accounts collection under their name
      const accSnap = await getDoc(doc(db, 'accounts', normalizeNameDocId(cleanName)));
      if (accSnap.exists()) {
        const accData = accSnap.data();
        const linkedId = String(accData.profileId || '');
        if (linkedId) {
          const linkedProf = await getDoc(doc(db, 'profiles', linkedId));
          if (linkedProf.exists()) {
            return hydrateProfileDoc(linkedId, linkedProf.data());
          }
        }
        if (typeof accData.avatarJson === 'string') {
          let avatar: AvatarConfig = { ...DEFAULT_AVATAR, name: cleanName };
          try {
            avatar = { ...DEFAULT_AVATAR, ...JSON.parse(accData.avatarJson) };
          } catch {}
          return {
            id: linkedId || cleanId || normalizeNameDocId(cleanName),
            name: String(accData.username || cleanName),
            avatar,
            isPublic: true,
            mapsCleared: 0,
            mapsCreated: 0,
            partiesPlayed: 0,
            partiesWon: 0,
            addonsCreated: 0,
            updatedAt: String(accData.updatedAt || ''),
          };
        }
      }
    }

    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

export function applyCloudProfileDataToLocal(
  profileId: string,
  data: Record<string, any>
): { profile: PlayerProfile; changed: boolean } {
  const current = getMyProfile();
  if (!profileId || current.id !== profileId) {
    return { profile: current, changed: false };
  }
  hydrateFeedFromCloudProfile(profileId, data);

  const resolvedName = String(data.name || current.name || 'Player').trim() || 'Player';
  let cloudAvatarParsed: AvatarConfig = { ...DEFAULT_AVATAR, name: resolvedName };
  const hasCloudAvatarJson = typeof data.avatarJson === 'string' && data.avatarJson.trim().length > 0;
  if (hasCloudAvatarJson) {
    try {
      cloudAvatarParsed = {
        ...DEFAULT_AVATAR,
        ...JSON.parse(data.avatarJson),
      };
    } catch {}
  }
  const cloudAvatar = attachLocalSkinToAvatar({
    ...stripLocalSkinFromAvatar(cloudAvatarParsed),
    name: cloudAvatarParsed.name || resolvedName,
  });

  const cloudAvatarUpdatedAt = String(data.avatarUpdatedAt || data.updatedAt || '');
  const cloudAvatarTime = Date.parse(cloudAvatarUpdatedAt) || 0;
  const localAvatarTime = Date.parse(current.avatarUpdatedAt || current.updatedAt || '') || 0;
  const cloudWriterId = String(data.avatarWriterId || '');
  const localDirty = isAvatarLocalDirty(profileId);
  const lastWriter = getLastSyncedAvatarWriter(profileId);

  const cloudAvatarStrippedJson = hasCloudAvatarJson
    ? JSON.stringify(stripLocalSkinFromAvatar(cloudAvatar))
    : '';
  const localAvatarStrippedJson = JSON.stringify(stripLocalSkinFromAvatar(current.avatar));
  const avatarDiffers = Boolean(
    hasCloudAvatarJson && cloudAvatarStrippedJson !== localAvatarStrippedJson
  );

  const remoteWriterUpdated =
    Boolean(cloudWriterId) &&
    cloudWriterId !== CLIENT_WRITER_ID &&
    cloudWriterId !== lastWriter;

  const shouldAdoptCloudAvatar =
    hasCloudAvatarJson &&
    ((!localDirty &&
      (cloudAvatarTime > localAvatarTime || (remoteWriterUpdated && avatarDiffers))) ||
      cloudAvatarTime > localAvatarTime + 1500);

  const nextAvatarUpdatedAt = shouldAdoptCloudAvatar
    ? cloudAvatarUpdatedAt || current.avatarUpdatedAt || new Date().toISOString()
    : current.avatarUpdatedAt || cloudAvatarUpdatedAt;

  const merged: PlayerProfile = {
    ...current,
    id: profileId,
    name: shouldAdoptCloudAvatar ? resolvedName : current.name,
    avatar: shouldAdoptCloudAvatar ? cloudAvatar : current.avatar,
    isPublic: data.isPublic !== undefined ? Boolean(data.isPublic) : current.isPublic,
    mapsCleared: Math.max(current.mapsCleared || 0, Number(data.mapsCleared || 0)),
    mapsCreated: Math.max(current.mapsCreated || 0, Number(data.mapsCreated || 0)),
    partiesPlayed: Math.max(current.partiesPlayed || 0, Number(data.partiesPlayed || 0)),
    partiesWon: Math.max(current.partiesWon || 0, Number(data.partiesWon || 0)),
    addonsCreated: Math.max(current.addonsCreated || 0, Number(data.addonsCreated || 0)),
    cubiomas2026Completed: Boolean(
      current.cubiomas2026Completed || data.cubiomas2026Completed
    ),
    ...(() => {
      const localYear = Number(current.cubiofestClaimedYear || 0);
      const cloudYear = Number(data.cubiofestClaimedYear || 0);
      const localDays = Array.isArray(current.cubiofestClaimedDays)
        ? current.cubiofestClaimedDays.filter((n) => Number.isInteger(n) && n >= 1 && n <= 12)
        : [];
      const cloudDays = Array.isArray(data.cubiofestClaimedDays)
        ? data.cubiofestClaimedDays
            .map((n: unknown) => Number(n))
            .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 12)
        : [];
      if (cloudYear > localYear && cloudYear > 2000) {
        return {
          cubiofestClaimedYear: cloudYear,
          cubiofestClaimedDays: Array.from(new Set(cloudDays)).sort((a, b) => a - b),
        };
      }
      if (cloudYear === localYear && cloudYear > 2000) {
        return {
          cubiofestClaimedYear: cloudYear,
          cubiofestClaimedDays: Array.from(new Set([...localDays, ...cloudDays])).sort(
            (a, b) => a - b
          ),
        };
      }
      if (localYear > 2000) {
        return {
          cubiofestClaimedYear: localYear,
          cubiofestClaimedDays: Array.from(new Set(localDays)).sort((a, b) => a - b),
        };
      }
      if (cloudDays.length > 0) {
        return {
          cubiofestClaimedYear: cloudYear > 2000 ? cloudYear : new Date().getFullYear(),
          cubiofestClaimedDays: Array.from(new Set(cloudDays)).sort((a, b) => a - b),
        };
      }
      return {};
    })(),
    isLocalAccount: false,
    avatarUpdatedAt: nextAvatarUpdatedAt,
    updatedAt:
      cloudAvatarTime > (Date.parse(current.updatedAt || '') || 0)
        ? String(data.updatedAt || current.updatedAt)
        : current.updatedAt,
  };

  const didChange =
    shouldAdoptCloudAvatar ||
    merged.mapsCleared !== current.mapsCleared ||
    merged.mapsCreated !== current.mapsCreated ||
    merged.partiesPlayed !== current.partiesPlayed ||
    merged.partiesWon !== current.partiesWon ||
    merged.addonsCreated !== current.addonsCreated ||
    merged.cubiomas2026Completed !== current.cubiomas2026Completed ||
    merged.cubiofestClaimedYear !== current.cubiofestClaimedYear ||
    JSON.stringify(merged.cubiofestClaimedDays || []) !==
      JSON.stringify(current.cubiofestClaimedDays || []);

  if (shouldAdoptCloudAvatar) {
    clearAvatarLocalDirty(profileId);
    setLastSyncedAvatarMeta(
      profileId,
      cloudAvatarTime || Date.now(),
      cloudWriterId || undefined
    );
  }

  if (didChange) {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(merged));
      localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(merged.avatar));
      window.dispatchEvent(new CustomEvent('cag_profile_update'));
    } catch {}
  }

  return { profile: merged, changed: didChange };
}

export async function syncMyProfileFromCloud(): Promise<PlayerProfile> {
  const current = getMyProfile();
  if (current.isLocalAccount || isStoredLocalAccountFlag() || current.id.startsWith('loc_')) {
    return current;
  }
  const startEpoch = getAvatarEpoch(current.id);
  try {
    const snap = await getDoc(doc(db, 'profiles', current.id));
    if (getAvatarEpoch(current.id) !== startEpoch) {
      return getMyProfile();
    }
    if (snap.exists()) {
      const data = snap.data();
      const { profile: applied } = applyCloudProfileDataToLocal(current.id, data);
      if (isAvatarLocalDirty(current.id)) {
        const localTime = Date.parse(applied.avatarUpdatedAt || applied.updatedAt || '') || 0;
        const cloudTime = Date.parse(String(data.avatarUpdatedAt || data.updatedAt || '')) || 0;
        if (localTime >= cloudTime) {
          await saveMyProfile({ name: applied.name }, applied.avatar);
        }
      }
      return getMyProfile();
    }

    // Fallback to accounts/{profileId} if profile doc missing
    const accSnap = await getDoc(doc(db, 'accounts', current.id)).catch(() => null);
    if (accSnap && accSnap.exists()) {
      const accData = accSnap.data();
      if (typeof accData.avatarJson === 'string' && !isAvatarLocalDirty(current.id)) {
        applyCloudProfileDataToLocal(current.id, {
          ...accData,
          name: accData.username || current.name,
        });
        return getMyProfile();
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `profiles/${current.id}`);
  }
  return getMyProfile();
}

export function subscribeMyCloudProfileAndWallet(
  profileId: string,
  onRemoteProfileData?: (profileId: string, data: Record<string, any>) => void
): () => void {
  if (!profileId || profileId.startsWith('loc_') || isStoredLocalAccountFlag()) {
    return () => {};
  }
  const ref = doc(db, 'profiles', profileId);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.metadata.hasPendingWrites || !snap.exists()) return;
      const data = snap.data();
      applyCloudProfileDataToLocal(profileId, data);
      if (onRemoteProfileData) {
        onRemoteProfileData(profileId, data);
      }
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `profiles/${profileId}`);
    }
  );
}

export function incrementProfileStat(
  stat: 'mapsCleared' | 'mapsCreated' | 'partiesPlayed' | 'partiesWon' | 'addonsCreated'
) {
  const current = getMyProfile();
  current[stat] = (current[stat] || 0) + 1;
  saveMyProfile(current).catch(() => {});
}

export interface LookedUpShareUser {
  id: string;
  name: string;
  avatar: AvatarConfig;
}

export async function lookupUserAvatarByUsername(
  usernameInput: string
): Promise<LookedUpShareUser | null> {
  const cleanName = (usernameInput || '').trim();
  if (!cleanName) return null;

  const parseAvatarSafe = (rawJson: any, fallbackName: string): AvatarConfig => {
    let parsed: AvatarConfig = { ...DEFAULT_AVATAR, name: fallbackName };
    try {
      if (typeof rawJson === 'string' && rawJson) {
        parsed = { ...DEFAULT_AVATAR, ...JSON.parse(rawJson), name: fallbackName };
      }
    } catch {}
    return parsed;
  };

  try {
    // 1. Check profiles by exact lowercase match
    const qLower = query(
      collection(db, 'profiles'),
      where('nameLower', '==', cleanName.toLowerCase())
    );
    const snapLower = await getDocs(qLower);
    if (!snapLower.empty) {
      const first = snapLower.docs[0];
      const data = first.data();
      const resolvedName = String(data.name || cleanName);
      return {
        id: String(data.id || first.id),
        name: resolvedName,
        avatar: parseAvatarSafe(data.avatarJson, resolvedName),
      };
    }

    // 2. Check profiles by exact case-sensitive name
    const qExact = query(collection(db, 'profiles'), where('name', '==', cleanName));
    const snapExact = await getDocs(qExact);
    if (!snapExact.empty) {
      const first = snapExact.docs[0];
      const data = first.data();
      const resolvedName = String(data.name || cleanName);
      return {
        id: String(data.id || first.id),
        name: resolvedName,
        avatar: parseAvatarSafe(data.avatarJson, resolvedName),
      };
    }

    // 3. Check accounts collection by normalized username doc ID
    const accSnap = await getDoc(doc(db, 'accounts', normalizeNameDocId(cleanName)));
    if (accSnap.exists()) {
      const accData = accSnap.data();
      const resolvedName = String(accData.username || cleanName);
      const linkedId = String(accData.profileId || normalizeNameDocId(cleanName));
      if (linkedId) {
        const linkedProf = await getDoc(doc(db, 'profiles', linkedId));
        if (linkedProf.exists()) {
          const pData = linkedProf.data();
          const pName = String(pData.name || resolvedName);
          return {
            id: String(pData.id || linkedId),
            name: pName,
            avatar: parseAvatarSafe(pData.avatarJson || accData.avatarJson, pName),
          };
        }
      }
      return {
        id: linkedId,
        name: resolvedName,
        avatar: parseAvatarSafe(accData.avatarJson, resolvedName),
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `profiles/${cleanName}`);
  }

  return null;
}

