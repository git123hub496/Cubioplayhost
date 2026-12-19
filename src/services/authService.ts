import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, setDoc, where } from 'firebase/firestore';
import {
  GoogleAuthProvider,
  OAuthProvider,
  isSignInWithEmailLink,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPopup,
} from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { getMyProfile } from './profileService';
import { attachLocalSkinToAvatar, stripLocalSkinFromAvatar } from './avatarStyle';
import {
  clearAvatarLocalDirty,
  clearWalletLocalDirty,
  setLastSyncedAvatarMeta,
} from './syncClientState';
import { PlayerProfile, AvatarConfig } from '../types';

export type AuthProviderType = 'password' | 'google' | 'apple' | 'microsoft' | 'novaid';
export type AuthProgressCallback = (percent: number, label: string) => void;

export interface AccountRecord {
  username: string;
  usernameLower?: string;
  passwordHash: string;
  alternatePasswordHashes?: string[];
  profileId: string;
  email?: string;
  emailVerified?: boolean;
  provider?: AuthProviderType;
  novaidUsername?: string;
  novaidUsernameLower?: string;
  novaidDisplayName?: string;
  novaidGrantId?: string;
  novaidLinkedAt?: string;
  ownedMapIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface EmailStatusResult {
  found: boolean;
  username?: string;
  profileId?: string;
  hasEmail: boolean;
  emailVerified: boolean;
  maskedEmail?: string;
  email?: string;
}

export function maskEmailAddress(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) return '';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

const AUTH_STORAGE_KEY = 'cag_account_auth';

// Helper to hash password using SHA-256 with Web Crypto
export async function hashPassword(password: string): Promise<string> {
  const salt = 'cag_secure_salt_';
  const encoder = new TextEncoder();
  const data = encoder.encode(salt + password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Sanitize username to safe alphanumeric document ID
export function normalizeAccountId(name: string): string {
  const cleaned = name.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return cleaned || 'player';
}

const ADRIAN_MERGE_SOURCE_LOWERS = new Set(['adrian', 'dev_', 'adrian_']);
const ELIZABETH_MERGE_SOURCE_LOWERS = new Set(['elsbeth', 'elizabeth']);

export async function resolveAccountRecord(
  usernameInput: string
): Promise<{ id: string; data: AccountRecord } | null> {
  const trimmedOrig = usernameInput.trim();
  if (!trimmedOrig) return null;
  const origLower = trimmedOrig.toLowerCase();
  const isAdrianAlias = ADRIAN_MERGE_SOURCE_LOWERS.has(origLower);
  const isElizabethAlias = ELIZABETH_MERGE_SOURCE_LOWERS.has(origLower);
  if (isAdrianAlias) {
    try {
      await mergeLegacyAccountsIntoAdrian_();
    } catch {}
  } else if (isElizabethAlias) {
    try {
      await mergeLegacyAccountsIntoElizabeth_();
    } catch {}
  }
  const trimmed = isAdrianAlias ? 'Adrian_' : isElizabethAlias ? 'Elizabeth' : trimmedOrig;
  const trimmedLower = trimmed.toLowerCase();
  const userDocId = normalizeAccountId(trimmed);

  // Primary lookup by canonical usernameLower / username / profile nameLower
  const [lowerQuerySnap, exactQuerySnap, profQuerySnap] = await Promise.all([
    getDocs(query(collection(db, 'accounts'), where('usernameLower', '==', trimmedLower))).catch(() => null),
    getDocs(query(collection(db, 'accounts'), where('username', '==', trimmed))).catch(() => null),
    getDocs(query(collection(db, 'profiles'), where('nameLower', '==', trimmedLower))).catch(() => null),
  ]);

  if (lowerQuerySnap && !lowerQuerySnap.empty) {
    const preferred =
      lowerQuerySnap.docs.find((d) => {
        const dt = d.data() as AccountRecord;
        return dt.profileId && d.id === dt.profileId;
      }) || lowerQuerySnap.docs[0];
    return { id: preferred.id, data: preferred.data() as AccountRecord };
  }

  if (exactQuerySnap && !exactQuerySnap.empty) {
    const preferred =
      exactQuerySnap.docs.find((d) => {
        const dt = d.data() as AccountRecord;
        return dt.profileId && d.id === dt.profileId;
      }) || exactQuerySnap.docs[0];
    return { id: preferred.id, data: preferred.data() as AccountRecord };
  }

  if (profQuerySnap && !profQuerySnap.empty) {
    const profileDoc = profQuerySnap.docs[0];
    const pid = String(profileDoc.data()?.id || profileDoc.id);
    if (pid) {
      const pidSnap = await getDoc(doc(db, 'accounts', pid)).catch(() => null);
      if (pidSnap && pidSnap.exists()) {
        return { id: pidSnap.id, data: pidSnap.data() as AccountRecord };
      }
    }
  }

  // Legacy doc-id fallback
  const [normSnap, rawSnap] = await Promise.all([
    getDoc(doc(db, 'accounts', userDocId)).catch(() => null),
    trimmed !== userDocId ? getDoc(doc(db, 'accounts', trimmed)).catch(() => null) : Promise.resolve(null),
  ]);

  if (normSnap && normSnap.exists()) {
    return { id: normSnap.id, data: normSnap.data() as AccountRecord };
  }
  if (rawSnap && rawSnap.exists()) {
    return { id: rawSnap.id, data: rawSnap.data() as AccountRecord };
  }

  return null;
}

export interface StoredAuthSession {
  username: string;
  profileId: string;
  hasPassword: boolean;
  authenticated: boolean;
  authProvider?: AuthProviderType;
  isLocal?: boolean;
}

export function getStoredAuthSession(): StoredAuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {}
  return null;
}

export function isCurrentAccountLocal(): boolean {
  const session = getStoredAuthSession();
  if (session?.isLocal === true) return true;
  if (typeof session?.profileId === 'string' && session.profileId.startsWith('loc_')) return true;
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

export function saveStoredAuthSession(session: StoredAuthSession) {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
  } catch {}
}

export function clearStoredAuthSession() {
  try {
    const existing = getStoredAuthSession();
    if (existing?.authProvider === 'novaid') {
      void fetch('/api/auth/novaid/logout', {
        method: 'POST',
        credentials: 'include',
      }).catch(() => {});
    }
    localStorage.removeItem(AUTH_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
  } catch {}
}

// Check if current account has a password saved in Firebase
export async function checkCurrentAccountHasPassword(): Promise<{
  hasPassword: boolean;
  username: string;
  profileId: string;
}> {
  const profile = getMyProfile();
  const profileId = profile.id;
  const username = profile.name || 'Player';

  if (isCurrentAccountLocal()) {
    return { hasPassword: false, username, profileId };
  }

  const session = getStoredAuthSession();
  if (session && session.profileId === profileId && session.hasPassword) {
    return { hasPassword: true, username: session.username, profileId };
  }

  // Check local storage password record
  const localSavedHash = localStorage.getItem('cag_local_password_hash');
  if (localSavedHash) {
    saveStoredAuthSession({
      username,
      profileId,
      hasPassword: true,
      authenticated: true,
    });
    return { hasPassword: true, username, profileId };
  }

  // Check Firestore account document by profileId
  try {
    const snap = await getDoc(doc(db, 'accounts', profileId));
    if (snap.exists() && snap.data().passwordHash) {
      saveStoredAuthSession({
        username: snap.data().username || username,
        profileId,
        hasPassword: true,
        authenticated: true,
      });
      return { hasPassword: true, username: snap.data().username || username, profileId };
    }
  } catch {
    // Graceful check fallback without error toast
  }

  // Also check by normalized username
  try {
    const userDocId = normalizeAccountId(username);
    const snapUser = await getDoc(doc(db, 'accounts', userDocId));
    if (snapUser.exists() && snapUser.data().passwordHash && snapUser.data().profileId === profileId) {
      saveStoredAuthSession({
        username,
        profileId,
        hasPassword: true,
        authenticated: true,
      });
      return { hasPassword: true, username, profileId };
    }
  } catch {
    // Graceful check fallback without error toast
  }

  return { hasPassword: false, username, profileId };
}

// Save or set a password for the current account to Firebase
export async function setAccountPassword(
  password: string,
  onProgress?: AuthProgressCallback
): Promise<{ success: boolean; profile?: PlayerProfile; error?: string }> {
  if (isCurrentAccountLocal()) {
    return {
      success: false,
      error: 'Local accounts only save to browser storage. Make your account public in Settings first.',
    };
  }
  if (!password || password.trim().length < 4) {
    return { success: false, error: 'Password must be at least 4 characters long.' };
  }

  const profile = getMyProfile();
  const profileId = profile.id;
  const username = profile.name || 'Player';
  const userDocId = normalizeAccountId(username);
  const now = new Date().toISOString();

  try {
    onProgress?.(25, 'Securing password...');
    const passwordHash = await hashPassword(password);

    const accountData: Partial<AccountRecord> = {
      username,
      usernameLower: username.toLowerCase(),
      passwordHash,
      profileId,
      updatedAt: now,
    };

    localStorage.setItem('cag_local_password_hash', passwordHash);
    saveStoredAuthSession({
      username,
      profileId,
      hasPassword: true,
      authenticated: true,
    });

    onProgress?.(65, 'Saving credentials to cloud...');
    try {
      const existingSnap = await getDoc(doc(db, 'accounts', profileId)).catch(() => null);
      const createdAt = existingSnap?.exists() ? existingSnap.data().createdAt || now : now;
      await setDoc(doc(db, 'accounts', profileId), { ...accountData, createdAt }, { merge: true });
    } catch (firestoreErr) {
      console.warn('Firestore password sync notice:', firestoreErr);
    }

    onProgress?.(100, 'Account secured!');
    return { success: true, profile };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to save password.',
    };
  }
}

// Log in with username and password (parallelized for speed + progress reporting)
export async function loginWithAccount(
  usernameInput: string,
  passwordInput: string,
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  requiresPasswordSetup?: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const trimmedUser = usernameInput.trim();
  if (!trimmedUser) {
    return { success: false, error: 'Please enter your username.' };
  }

  const userDocId = normalizeAccountId(trimmedUser);

  try {
    onProgress?.(15, 'Looking up account...');
    const [resolved, computedHash] = await Promise.all([
      resolveAccountRecord(trimmedUser),
      hashPassword(passwordInput),
    ]);

    if (!resolved) {
      return {
        success: false,
        error: 'Account not found. Please check spelling or create a new account.',
      };
    }

    const data = resolved.data;
    onProgress?.(42, 'Verifying password...');

    if (!data.passwordHash) {
      return {
        success: false,
        requiresPasswordSetup: true,
        error: 'Secure your account! Add a password now.',
      };
    }

    const altHashes = Array.isArray(data.alternatePasswordHashes)
      ? data.alternatePasswordHashes
      : [];
    const passwordMatches =
      computedHash === data.passwordHash || altHashes.includes(computedHash);
    if (!passwordMatches) {
      return { success: false, error: 'Incorrect password. Please try again.' };
    }

    onProgress?.(65, 'Loading profile, coins & maps...');
    const profileId = data.profileId;

    // Run profile read + parallel owned maps sync simultaneously
    const [profileSnap] = await Promise.all([
      getDoc(doc(db, 'profiles', profileId)),
      import('./mapStorage')
        .then(({ syncUserOwnedMapsFromCloud }) => syncUserOwnedMapsFromCloud(profileId, data.username))
        .catch(() => []),
    ]);

    let loadedProfile: PlayerProfile;
    if (profileSnap.exists()) {
      const pData = profileSnap.data();
      let avatar: AvatarConfig = {
        name: data.username,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      };
      try {
        if (pData.avatarJson) avatar = JSON.parse(pData.avatarJson);
      } catch {}
      avatar = attachLocalSkinToAvatar({ ...stripLocalSkinFromAvatar(avatar), name: data.username });

      const avatarTs = String(pData.avatarUpdatedAt || pData.updatedAt || new Date().toISOString());
      loadedProfile = {
        id: profileId,
        name: data.username,
        avatar,
        isPublic: pData.isPublic !== undefined ? Boolean(pData.isPublic) : true,
        mapsCleared: Number(pData.mapsCleared || 0),
        mapsCreated: Number(pData.mapsCreated || 0),
        partiesPlayed: Number(pData.partiesPlayed || 0),
        partiesWon: Number(pData.partiesWon || 0),
        addonsCreated: Number(pData.addonsCreated || 0),
        avatarUpdatedAt: avatarTs,
        updatedAt: String(pData.updatedAt || avatarTs),
      };
      setLastSyncedAvatarMeta(profileId, Date.parse(avatarTs) || 0, pData.avatarWriterId ? String(pData.avatarWriterId) : undefined);
    } else {
      const defaultAvatar: AvatarConfig = attachLocalSkinToAvatar({
        name: data.username,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      });
      const nowIso = new Date().toISOString();
      loadedProfile = {
        id: profileId,
        name: data.username,
        avatar: defaultAvatar,
        isPublic: true,
        mapsCleared: 0,
        mapsCreated: 0,
        partiesPlayed: 0,
        partiesWon: 0,
        addonsCreated: 0,
        avatarUpdatedAt: nowIso,
        updatedAt: nowIso,
      };
    }

    // Clear stale local dirty flags before adopting cloud profile & wallet
    clearAvatarLocalDirty(profileId);
    clearWalletLocalDirty(profileId);

    // Persist login to local session
    localStorage.setItem('cag_party_player_id', profileId);
    localStorage.setItem('cag_my_creator_id', profileId);
    localStorage.setItem('cag_player_profile', JSON.stringify(loadedProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(loadedProfile.avatar));

    saveStoredAuthSession({
      username: data.username,
      profileId,
      hasPassword: true,
      authenticated: true,
    });

    onProgress?.(88, 'Syncing pets & coins...');
    try {
      const { syncPetWalletFromCloud } = await import('./petService');
      await syncPetWalletFromCloud();
    } catch {}

    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    onProgress?.(100, 'Signed in!');

    return { success: true, profile: loadedProfile };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `accounts/${userDocId}`);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Login failed. Please try again.',
    };
  }
}

export const MAX_USERNAME_LENGTH = 14;

export function validateNewUsername(rawName: string): string | null {
  const trimmed = rawName.trim();
  if (trimmed.length < 2 || trimmed.length > MAX_USERNAME_LENGTH) {
    return `Username must be between 2 and ${MAX_USERNAME_LENGTH} characters.`;
  }
  if (trimmed.toLowerCase().includes('cubio')) {
    return 'Usernames cannot contain "Cubio" so accounts do not look official.';
  }
  return null;
}

// Create brand new account with username and password
export async function createAccountWithPassword(
  usernameInput: string,
  passwordInput: string,
  onProgress?: AuthProgressCallback
): Promise<{ success: boolean; profile?: PlayerProfile; error?: string }> {
  const trimmedUser = usernameInput.trim();
  const usernameErr = validateNewUsername(trimmedUser);
  if (usernameErr) {
    return { success: false, error: usernameErr };
  }
  if (!passwordInput || passwordInput.trim().length < 4) {
    return { success: false, error: 'Password must be at least 4 characters long.' };
  }

  const userDocId = normalizeAccountId(trimmedUser);

  try {
    onProgress?.(20, 'Checking username availability...');
    const [existingAccount, passwordHash] = await Promise.all([
      resolveAccountRecord(trimmedUser),
      hashPassword(passwordInput),
    ]);
    if (existingAccount) {
      return { success: false, error: 'Username is already taken. Please choose another or log in.' };
    }

    onProgress?.(50, 'Creating profile & credentials...');
    const newProfileId = `ply_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const now = new Date().toISOString();

    const newProfile: PlayerProfile = {
      id: newProfileId,
      name: trimmedUser,
      avatar: {
        name: trimmedUser,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      },
      isPublic: true,
      mapsCleared: 0,
      mapsCreated: 0,
      partiesPlayed: 0,
      partiesWon: 0,
      addonsCreated: 0,
      updatedAt: now,
    };

    const initialAvatar: AvatarConfig = stripLocalSkinFromAvatar({
      ...newProfile.avatar,
      name: trimmedUser,
    });
    const avatarJson = JSON.stringify(initialAvatar);

    const accountData: AccountRecord & { avatarJson: string } = {
      username: trimmedUser,
      usernameLower: trimmedUser.toLowerCase(),
      passwordHash,
      profileId: newProfileId,
      avatarJson,
      createdAt: now,
      updatedAt: now,
    };

    await Promise.all([
      setDoc(doc(db, 'accounts', newProfileId), accountData),
      setDoc(doc(db, 'profiles', newProfileId), {
        id: newProfileId,
        name: trimmedUser,
        nameLower: trimmedUser.toLowerCase(),
        avatarJson,
        isPublic: true,
        mapsCleared: 0,
        mapsCreated: 0,
        partiesPlayed: 0,
        partiesWon: 0,
        addonsCreated: 0,
        createdAt: now,
        updatedAt: now,
      }),
    ]);

    const localAvatar = attachLocalSkinToAvatar(newProfile.avatar);
    const localNewProfile = { ...newProfile, avatar: localAvatar };
    localStorage.setItem('cag_party_player_id', newProfileId);
    localStorage.setItem('cag_my_creator_id', newProfileId);
    localStorage.setItem('cag_player_profile', JSON.stringify(localNewProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(localAvatar));

    saveStoredAuthSession({
      username: trimmedUser,
      profileId: newProfileId,
      hasPassword: true,
      authenticated: true,
    });

    onProgress?.(85, 'Syncing workspace...');
    try {
      const { syncUserOwnedMapsFromCloud } = await import('./mapStorage');
      await syncUserOwnedMapsFromCloud(newProfileId, trimmedUser);
    } catch {}

    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    onProgress?.(100, 'Account created!');

    return { success: true, profile: newProfile };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `accounts/${userDocId}`);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create account.',
    };
  }
}

// Check if a target username already exists in Firestore accounts
export async function checkUsernameExists(username: string): Promise<boolean> {
  const trimmed = username.trim();
  if (!trimmed) return false;
  try {
    const resolved = await resolveAccountRecord(trimmed);
    return Boolean(resolved);
  } catch {
    return false;
  }
}

// Create a browser-only Local Account (no cloud writes, no cloud map publishing, no World Records)
export function createLocalAccount(
  usernameInput: string
): { success: boolean; profile?: PlayerProfile; error?: string } {
  const trimmedUser = usernameInput.trim();
  const usernameErr = validateNewUsername(trimmedUser);
  if (usernameErr) {
    return { success: false, error: usernameErr };
  }

  const localProfileId = `loc_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const now = new Date().toISOString();

  const localAvatar: AvatarConfig = attachLocalSkinToAvatar({
    name: trimmedUser,
    color: '#ffffff',
    eyeStyle: 'normal',
    hat: 'none',
    trail: 'none',
  });

  const localProfile: PlayerProfile = {
    id: localProfileId,
    name: trimmedUser,
    avatar: localAvatar,
    isPublic: false,
    isLocalAccount: true,
    mapsCleared: 0,
    mapsCreated: 0,
    partiesPlayed: 0,
    partiesWon: 0,
    addonsCreated: 0,
    updatedAt: now,
  };

  try {
    localStorage.removeItem('cag_local_password_hash');
    localStorage.removeItem('cag_account_email');
    localStorage.setItem('cag_owned_map_ids', JSON.stringify([]));
    localStorage.setItem('cag_party_player_id', localProfileId);
    localStorage.setItem('cag_my_creator_id', localProfileId);
    localStorage.setItem('cag_player_profile', JSON.stringify(localProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(localAvatar));
  } catch {}

  saveStoredAuthSession({
    username: trimmedUser,
    profileId: localProfileId,
    hasPassword: false,
    authenticated: true,
    isLocal: true,
  });

  window.dispatchEvent(new CustomEvent('cag_profile_update'));
  window.dispatchEvent(new CustomEvent('cag_maps_updated'));
  window.dispatchEvent(new CustomEvent('cag_auth_changed'));

  return { success: true, profile: localProfile };
}

// Convert a browser-only Local Account into a public cloud account from Settings
export async function upgradeLocalAccountToPublic(
  newUsernameInput: string,
  passwordInput: string,
  onProgress?: AuthProgressCallback
): Promise<{ success: boolean; profile?: PlayerProfile; error?: string }> {
  if (!isCurrentAccountLocal()) {
    return { success: false, error: 'Current account is already a cloud account.' };
  }

  const currentProfile = getMyProfile();
  const oldLocalId = currentProfile.id;
  const trimmedUser = (newUsernameInput || currentProfile.name || '').trim();
  const usernameErr = validateNewUsername(trimmedUser);
  if (usernameErr) {
    return { success: false, error: usernameErr };
  }
  if (!passwordInput || passwordInput.trim().length < 4) {
    return { success: false, error: 'Password must be at least 4 characters long.' };
  }

  try {
    onProgress?.(20, 'Checking username availability...');
    const [existingAccount, passwordHash] = await Promise.all([
      resolveAccountRecord(trimmedUser),
      hashPassword(passwordInput),
    ]);
    if (existingAccount) {
      return {
        success: false,
        error: 'Username is already taken on the cloud. Choose a different username.',
      };
    }

    onProgress?.(45, 'Creating public cloud account...');
    const newProfileId = `ply_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const now = new Date().toISOString();

    const cleanAvatar: AvatarConfig = stripLocalSkinFromAvatar({
      ...currentProfile.avatar,
      name: trimmedUser,
    });
    const avatarJson = JSON.stringify(cleanAvatar);

    const publicProfile: PlayerProfile = {
      id: newProfileId,
      name: trimmedUser,
      avatar: attachLocalSkinToAvatar({
        ...currentProfile.avatar,
        name: trimmedUser,
      }),
      isPublic: true,
      isLocalAccount: false,
      mapsCleared: Number(currentProfile.mapsCleared || 0),
      mapsCreated: Number(currentProfile.mapsCreated || 0),
      partiesPlayed: Number(currentProfile.partiesPlayed || 0),
      partiesWon: Number(currentProfile.partiesWon || 0),
      addonsCreated: Number(currentProfile.addonsCreated || 0),
      cubiomas2026Completed: Boolean(currentProfile.cubiomas2026Completed),
      updatedAt: now,
    };

    const accountData: AccountRecord & { avatarJson: string } = {
      username: trimmedUser,
      usernameLower: trimmedUser.toLowerCase(),
      passwordHash,
      profileId: newProfileId,
      avatarJson,
      createdAt: now,
      updatedAt: now,
    };

    await Promise.all([
      setDoc(doc(db, 'accounts', newProfileId), accountData),
      setDoc(doc(db, 'profiles', newProfileId), {
        id: newProfileId,
        name: trimmedUser,
        nameLower: trimmedUser.toLowerCase(),
        avatarJson,
        isPublic: true,
        mapsCleared: publicProfile.mapsCleared,
        mapsCreated: publicProfile.mapsCreated,
        partiesPlayed: publicProfile.partiesPlayed,
        partiesWon: publicProfile.partiesWon,
        addonsCreated: publicProfile.addonsCreated,
        cubiomas2026Completed: Boolean(publicProfile.cubiomas2026Completed),
        createdAt: now,
        updatedAt: now,
      }),
    ]);

    onProgress?.(70, 'Migrating local maps, worlds & wallet...');

    // Migrate browser-only pet wallet from old local profile ID to new cloud profile ID
    try {
      const oldWalletRaw = localStorage.getItem(`cag_pet_wallet_v1_${oldLocalId}`);
      if (oldWalletRaw) {
        localStorage.setItem(`cag_pet_wallet_v1_${newProfileId}`, oldWalletRaw);
      }
    } catch {}

    // Migrate local maps authored by this local account so they now belong to the public profile ID and unlock publishing
    const migratedMapIds: string[] = [];
    try {
      const rawLocalMaps = localStorage.getItem('cag_local_saved_maps');
      if (rawLocalMaps) {
        const parsed = JSON.parse(rawLocalMaps);
        if (Array.isArray(parsed)) {
          const updatedMaps = parsed.map((m: any) => {
            if (m && (m.authorId === oldLocalId || (m.localOnly && m.authorId === oldLocalId))) {
              const copy = { ...m, authorId: newProfileId, authorName: trimmedUser };
              delete copy.localOnly;
              if (copy.id) migratedMapIds.push(String(copy.id));
              return copy;
            }
            return m;
          });
          localStorage.setItem('cag_local_saved_maps', JSON.stringify(updatedMaps));
        }
      }
    } catch {}

    // Migrate local worlds authored by this local account
    try {
      const rawLocalWorlds = localStorage.getItem('cag_local_worlds');
      if (rawLocalWorlds) {
        const parsed = JSON.parse(rawLocalWorlds);
        if (Array.isArray(parsed)) {
          const updatedWorlds = parsed.map((w: any) => {
            if (w && w.authorId === oldLocalId) {
              const copy = { ...w, authorId: newProfileId, authorName: trimmedUser };
              delete copy.localOnly;
              return copy;
            }
            return w;
          });
          localStorage.setItem('cag_local_worlds', JSON.stringify(updatedWorlds));
        }
      }
    } catch {}

    localStorage.setItem('cag_local_password_hash', passwordHash);
    localStorage.setItem('cag_owned_map_ids', JSON.stringify(migratedMapIds));
    localStorage.setItem('cag_party_player_id', newProfileId);
    localStorage.setItem('cag_my_creator_id', newProfileId);
    localStorage.setItem('cag_player_profile', JSON.stringify(publicProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(publicProfile.avatar));

    saveStoredAuthSession({
      username: trimmedUser,
      profileId: newProfileId,
      hasPassword: true,
      authenticated: true,
      isLocal: false,
    });

    try {
      const { getPetWallet, persistWalletToCloud } = await import('./petService');
      await persistWalletToCloud(newProfileId, getPetWallet());
    } catch {}

    window.dispatchEvent(new CustomEvent('cag_maps_updated'));
    window.dispatchEvent(new CustomEvent('cag_wallet_update'));
    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    onProgress?.(100, 'Account is now public!');

    return { success: true, profile: publicProfile };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to make local account public.',
    };
  }
}

function syncLocalCachesForUsernameChange(
  oldUsername: string,
  newUsername: string,
  profileId: string
): void {
  const oldLower = (oldUsername || '').trim().toLowerCase();
  const matches = (idVal?: unknown, nameVal?: unknown): boolean => {
    const cid = String(idVal || '').trim();
    const cname = String(nameVal || '').trim().toLowerCase();
    return (Boolean(profileId) && cid === profileId) || (Boolean(oldLower) && cname === oldLower);
  };
  const mapNameList = (list: unknown): { changed: boolean; next: string[] } => {
    if (!Array.isArray(list)) return { changed: false, next: [] };
    let changed = false;
    const next = list.map((n) => {
      const s = String(n || '');
      if (oldLower && s.trim().toLowerCase() === oldLower) {
        changed = true;
        return newUsername;
      }
      return s;
    });
    return { changed, next };
  };

  try {
    for (const key of ['cag_local_worlds', 'cag_cached_explore_worlds']) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const next = parsed.map((w: any) =>
          w && matches(w.authorId, w.authorName)
            ? { ...w, authorName: newUsername, ...(profileId ? { authorId: profileId } : {}) }
            : w
        );
        localStorage.setItem(key, JSON.stringify(next));
      }
    }
  } catch {}

  try {
    for (const key of [
      'cag_local_plugins_data',
      'cag_cached_community_plugins',
      'cag_installed_plugins_data',
    ]) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const next = parsed.map((p: any) =>
          p && matches(p.authorId, p.authorName)
            ? { ...p, authorName: newUsername, ...(profileId ? { authorId: profileId } : {}) }
            : p
        );
        localStorage.setItem(key, JSON.stringify(next));
      }
    }
  } catch {}

  try {
    const rawTracks = localStorage.getItem('cag_sound_editor_tracks');
    if (rawTracks) {
      const parsed = JSON.parse(rawTracks);
      if (Array.isArray(parsed)) {
        const next = parsed.map((t: any) =>
          t && matches(t.authorId, t.authorName)
            ? { ...t, authorName: newUsername, ...(profileId ? { authorId: profileId } : {}) }
            : t
        );
        localStorage.setItem('cag_sound_editor_tracks', JSON.stringify(next));
      }
    }
  } catch {}

  try {
    const rawRooms = localStorage.getItem('cag_local_chat_rooms_v1');
    if (rawRooms) {
      const parsed = JSON.parse(rawRooms);
      if (Array.isArray(parsed)) {
        const nextRooms = parsed.map((r: any) => {
          if (!r || typeof r !== 'object') return r;
          const nextRoom = { ...r };
          if (matches(r.createdById, r.createdByName)) {
            nextRoom.createdByName = newUsername;
          }
          if (matches(r.lastMessageSenderId, r.lastMessageSenderName)) {
            nextRoom.lastMessageSenderName = newUsername;
          }
          const m = mapNameList(r.memberNames);
          if (m.changed) nextRoom.memberNames = m.next;
          const a = mapNameList(r.acceptedMemberNames);
          if (a.changed) nextRoom.acceptedMemberNames = a.next;
          const d = mapNameList(r.deniedMemberNames);
          if (d.changed) nextRoom.deniedMemberNames = d.next;
          const b = mapNameList(r.blockedByNames);
          if (b.changed) nextRoom.blockedByNames = b.next;
          if (!r.isGroup && oldLower && String(r.name || '').trim().toLowerCase() === oldLower) {
            nextRoom.name = newUsername;
          }
          return nextRoom;
        });
        localStorage.setItem('cag_local_chat_rooms_v1', JSON.stringify(nextRooms));
      }
    }
  } catch {}

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('cag_local_chat_msgs_v1_')) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) continue;
      let changed = false;
      const nextMsgs = parsed.map((msg: any) => {
        if (!msg || typeof msg !== 'object') return msg;
        const nextMsg = { ...msg };
        if (matches(msg.senderId, msg.senderName)) {
          nextMsg.senderName = newUsername;
          if (typeof msg.senderAvatarJson === 'string' && msg.senderAvatarJson) {
            try {
              const av = JSON.parse(msg.senderAvatarJson);
              av.name = newUsername;
              nextMsg.senderAvatarJson = JSON.stringify(av);
            } catch {}
          }
          changed = true;
        }
        if (oldLower && String(msg.mapAuthor || '').trim().toLowerCase() === oldLower) {
          nextMsg.mapAuthor = newUsername;
          changed = true;
        }
        return nextMsg;
      });
      if (changed) {
        localStorage.setItem(key, JSON.stringify(nextMsgs));
      }
    }
  } catch {}
}

// Change username and sync all authored maps, world records, chat messages, and items to the new username
export async function changeUsernameAndSyncAllMaps(
  oldUsername: string,
  newUsername: string
): Promise<{ success: boolean; updatedMaps: number; error?: string }> {
  const trimmedNew = newUsername.trim();
  const usernameErr = validateNewUsername(trimmedNew);
  if (usernameErr) {
    return { success: false, updatedMaps: 0, error: usernameErr };
  }

  const profile = getMyProfile();
  const profileId = profile.id;
  const oldLower = (oldUsername || '').trim().toLowerCase();
  const newLower = trimmedNew.toLowerCase();
  const now = new Date().toISOString();
  const newUserDocId = normalizeAccountId(trimmedNew);

  if (isCurrentAccountLocal()) {
    const updatedProfile: PlayerProfile = {
      ...profile,
      name: trimmedNew,
      avatar: {
        ...profile.avatar,
        name: trimmedNew,
      },
      isPublic: false,
      isLocalAccount: true,
      updatedAt: now,
    };
    let updatedCount = 0;
    try {
      localStorage.setItem('cag_player_profile', JSON.stringify(updatedProfile));
      localStorage.setItem('cag_player_avatar', JSON.stringify(updatedProfile.avatar));
      const { updateAllMapsAuthor } = await import('./mapStorage');
      const { postUsernameRenameNoticesInChatRooms } = await import('./chatService');
      updatedCount = await updateAllMapsAuthor(oldUsername, trimmedNew, profileId);
      syncLocalCachesForUsernameChange(oldUsername, trimmedNew, profileId);
      if (oldLower && oldLower !== newLower) {
        await postUsernameRenameNoticesInChatRooms(oldUsername, trimmedNew, profileId, false);
      }
    } catch {}
    const existingAuth = getStoredAuthSession();
    if (existingAuth) {
      saveStoredAuthSession({ ...existingAuth, username: trimmedNew, isLocal: true });
    }
    window.dispatchEvent(new CustomEvent('cag_maps_updated'));
    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    return { success: true, updatedMaps: updatedCount };
  }

  try {
    const syncedAvatar: AvatarConfig = stripLocalSkinFromAvatar({
      ...profile.avatar,
      name: trimmedNew,
    });
    const avatarJson = JSON.stringify(syncedAvatar);

    // 1. Update Firestore profile document
    await setDoc(
      doc(db, 'profiles', profileId),
      {
        name: trimmedNew,
        nameLower: newLower,
        avatarJson,
        updatedAt: now,
      },
      { merge: true }
    );

    // 2. Update Firestore account document
    const oldAccountSnap = await getDoc(doc(db, 'accounts', profileId));
    let passwordHash = '';
    if (oldAccountSnap.exists()) {
      passwordHash = oldAccountSnap.data().passwordHash || '';
    } else {
      const localHash = localStorage.getItem('cag_local_password_hash');
      if (localHash) passwordHash = localHash;
    }

    const existingData = oldAccountSnap.exists() ? (oldAccountSnap.data() as Partial<AccountRecord>) : {};
    const accountData: Partial<AccountRecord> & { avatarJson: string } = {
      username: trimmedNew,
      usernameLower: newLower,
      passwordHash,
      profileId,
      ...(existingData.email ? { email: existingData.email } : {}),
      ...(existingData.emailVerified !== undefined ? { emailVerified: existingData.emailVerified } : {}),
      avatarJson,
      createdAt: existingData.createdAt || now,
      updatedAt: now,
    };

    await setDoc(doc(db, 'accounts', profileId), accountData, { merge: true });
    const oldUserDocId = normalizeAccountId(oldUsername);
    if (oldUserDocId && oldUserDocId !== profileId) {
      deleteDoc(doc(db, 'accounts', oldUserDocId)).catch(() => {});
    }
    if (newUserDocId && newUserDocId !== profileId) {
      deleteDoc(doc(db, 'accounts', newUserDocId)).catch(() => {});
    }

    // 3. Update local profile, session & local caches immediately
    const updatedProfile: PlayerProfile = {
      ...profile,
      name: trimmedNew,
      avatar: {
        ...profile.avatar,
        name: trimmedNew,
      },
      updatedAt: now,
    };

    localStorage.setItem('cag_player_profile', JSON.stringify(updatedProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(updatedProfile.avatar));
    syncLocalCachesForUsernameChange(oldUsername, trimmedNew, profileId);

    const existingAuth = getStoredAuthSession();
    if (existingAuth) {
      saveStoredAuthSession({
        ...existingAuth,
        username: trimmedNew,
      });
    }

    // 4. Dynamically import services & sync maps, WRs, pet WRs, addons, worlds, plugins, sounds, chats, forums, market stands, gifts, devices, feedback
    const { updateAllMapsAuthor } = await import('./mapStorage');
    const { updateAllAddonsAuthor } = await import('./addonService');
    const { invalidateWorldsCache } = await import('./worldStorage');
    const { invalidatePluginsCloudCache } = await import('./pluginService');

    const [updatedMaps] = await Promise.all([
      updateAllMapsAuthor(oldUsername, trimmedNew, profileId),
      updateAllAddonsAuthor(oldUsername, trimmedNew, profileId),
    ]);

    const matchesUser = (idVal?: unknown, nameVal?: unknown): boolean => {
      const cid = String(idVal || '').trim();
      const cname = String(nameVal || '').trim().toLowerCase();
      return (Boolean(profileId) && cid === profileId) || (Boolean(oldLower) && cname === oldLower);
    };
    const updateNameList = (arr: unknown): { changed: boolean; next: string[] } => {
      if (!Array.isArray(arr)) return { changed: false, next: [] };
      let changed = false;
      const seen = new Set<string>();
      const next: string[] = [];
      for (const raw of arr) {
        const s = String(raw || '').trim();
        if (!s) continue;
        const mapped = oldLower && s.toLowerCase() === oldLower ? trimmedNew : s;
        if (mapped !== s) changed = true;
        const k = mapped.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          next.push(mapped);
        }
      }
      return { changed, next };
    };
    const updateAvatarJsonName = (raw: unknown): string | undefined => {
      if (typeof raw !== 'string' || !raw.trim()) return undefined;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          parsed.name = trimmedNew;
          return JSON.stringify(parsed).slice(0, 4000);
        }
      } catch {}
      return undefined;
    };

    const syncWrites: Promise<unknown>[] = [];

    const [
      collabSnap,
      worldsSnap,
      pluginsSnap,
      soundsSnap,
      survivalSnap,
      modsSnap,
      standsSnap,
      giftsSnap,
      forumsSnap,
      chatSnap,
      devicesSnap,
      feedbackSnap,
    ] = await Promise.all([
      getDocs(collection(db, 'map_collab')).catch(() => null),
      getDocs(collection(db, 'worlds')).catch(() => null),
      getDocs(collection(db, 'plugins')).catch(() => null),
      getDocs(collection(db, 'sound_tracks')).catch(() => null),
      getDocs(collection(db, 'survival_servers')).catch(() => null),
      getDocs(collection(db, 'survival_mods')).catch(() => null),
      getDocs(collection(db, 'market_stands')).catch(() => null),
      getDocs(collection(db, 'gifts')).catch(() => null),
      getDocs(collection(db, 'forums')).catch(() => null),
      getDocs(collection(db, 'chat_rooms')).catch(() => null),
      getDocs(collection(db, 'devices')).catch(() => null),
      getDocs(collection(db, 'feedback')).catch(() => null),
    ]);

    collabSnap?.forEach((d) => {
      const dt = d.data() || {};
      if (matchesUser(dt.ownerId, dt.ownerName) && dt.ownerName !== trimmedNew) {
        syncWrites.push(
          setDoc(
            doc(db, 'map_collab', d.id),
            { ownerName: trimmedNew, ...(profileId ? { ownerId: profileId } : {}) },
            { merge: true }
          ).catch(() => {})
        );
      }
    });

    worldsSnap?.forEach((d) => {
      const dt = d.data() || {};
      if (matchesUser(dt.authorId, dt.authorName) && dt.authorName !== trimmedNew) {
        syncWrites.push(
          setDoc(
            doc(db, 'worlds', d.id),
            { authorName: trimmedNew, ...(profileId ? { authorId: profileId } : {}) },
            { merge: true }
          ).catch(() => {})
        );
      }
    });

    pluginsSnap?.forEach((d) => {
      const dt = d.data() || {};
      if (matchesUser(dt.authorId, dt.authorName) && dt.authorName !== trimmedNew) {
        syncWrites.push(
          setDoc(
            doc(db, 'plugins', d.id),
            { authorName: trimmedNew, ...(profileId ? { authorId: profileId } : {}) },
            { merge: true }
          ).catch(() => {})
        );
      }
    });

    soundsSnap?.forEach((d) => {
      const dt = d.data() || {};
      if (matchesUser(dt.authorId, dt.authorName)) {
        let nextTrackJson = typeof dt.trackJson === 'string' ? dt.trackJson : undefined;
        if (nextTrackJson) {
          try {
            const parsed = JSON.parse(nextTrackJson);
            parsed.authorName = trimmedNew;
            if (profileId) parsed.authorId = profileId;
            nextTrackJson = JSON.stringify(parsed);
          } catch {}
        }
        syncWrites.push(
          setDoc(
            doc(db, 'sound_tracks', d.id),
            {
              authorName: trimmedNew,
              ...(profileId ? { authorId: profileId } : {}),
              ...(nextTrackJson ? { trackJson: nextTrackJson } : {}),
            },
            { merge: true }
          ).catch(() => {})
        );
      }
    });

    survivalSnap?.forEach((d) => {
      const dt = d.data() || {};
      if (matchesUser(dt.ownerId, dt.ownerName) && dt.ownerName !== trimmedNew) {
        syncWrites.push(
          setDoc(
            doc(db, 'survival_servers', d.id),
            { ownerName: trimmedNew, ...(profileId ? { ownerId: profileId } : {}) },
            { merge: true }
          ).catch(() => {})
        );
      }
    });

    modsSnap?.forEach((d) => {
      const dt = d.data() || {};
      if (matchesUser(dt.authorId, dt.authorName) && dt.authorName !== trimmedNew) {
        syncWrites.push(
          setDoc(
            doc(db, 'survival_mods', d.id),
            { authorName: trimmedNew, ...(profileId ? { authorId: profileId } : {}) },
            { merge: true }
          ).catch(() => {})
        );
      }
    });

    standsSnap?.forEach((d) => {
      const dt = d.data() || {};
      if (d.id === profileId || matchesUser(dt.ownerId, dt.ownerName)) {
        const nextAvJson = updateAvatarJsonName(dt.ownerAvatarJson);
        syncWrites.push(
          setDoc(
            doc(db, 'market_stands', d.id),
            {
              ownerName: trimmedNew,
              ...(profileId ? { ownerId: profileId } : {}),
              ...(nextAvJson ? { ownerAvatarJson: nextAvJson } : {}),
            },
            { merge: true }
          ).catch(() => {})
        );
      }
    });

    giftsSnap?.forEach((d) => {
      const dt = d.data() || {};
      const patch: Record<string, any> = {};
      if (matchesUser(dt.toUserId, dt.toUsername || dt.toUsernameLower)) {
        patch.toUsername = trimmedNew;
        patch.toUsernameLower = newLower;
        if (profileId) patch.toUserId = profileId;
      }
      if (matchesUser(dt.fromUserId, dt.fromUsername)) {
        patch.fromUsername = trimmedNew;
        if (profileId) patch.fromUserId = profileId;
      }
      if (Object.keys(patch).length > 0) {
        syncWrites.push(setDoc(doc(db, 'gifts', d.id), patch, { merge: true }).catch(() => {}));
      }
    });

    const forumAnswerSyncs: Promise<void>[] = [];
    forumsSnap?.forEach((d) => {
      const dt = d.data() || {};
      if (matchesUser(dt.authorId, dt.authorName)) {
        const nextAvJson = updateAvatarJsonName(dt.authorAvatarJson);
        syncWrites.push(
          setDoc(
            doc(db, 'forums', d.id),
            {
              authorName: trimmedNew,
              ...(profileId ? { authorId: profileId } : {}),
              ...(nextAvJson ? { authorAvatarJson: nextAvJson } : {}),
            },
            { merge: true }
          ).catch(() => {})
        );
      }
      forumAnswerSyncs.push(
        getDocs(collection(db, 'forums', d.id, 'answers'))
          .then((ansSnap) => {
            ansSnap.forEach((ansDoc) => {
              const ans = ansDoc.data() || {};
              if (matchesUser(ans.authorId, ans.authorName)) {
                const nextAvJson = updateAvatarJsonName(ans.authorAvatarJson);
                syncWrites.push(
                  setDoc(
                    doc(db, 'forums', d.id, 'answers', ansDoc.id),
                    {
                      authorName: trimmedNew,
                      ...(profileId ? { authorId: profileId } : {}),
                      ...(nextAvJson ? { authorAvatarJson: nextAvJson } : {}),
                    },
                    { merge: true }
                  ).catch(() => {})
                );
              }
            });
          })
          .catch(() => {})
      );
    });

    const chatMessageSyncs: Promise<void>[] = [];
    chatSnap?.forEach((d) => {
      const dt = d.data() || {};
      const roomPatch: Record<string, any> = {};
      if (matchesUser(dt.createdById, dt.createdByName) && dt.createdByName !== trimmedNew) {
        roomPatch.createdByName = trimmedNew;
      }
      if (matchesUser(dt.lastMessageSenderId, dt.lastMessageSenderName) && dt.lastMessageSenderName !== trimmedNew) {
        roomPatch.lastMessageSenderName = trimmedNew;
      }
      const mRes = updateNameList(dt.memberNames);
      if (mRes.changed) roomPatch.memberNames = mRes.next;
      const aRes = updateNameList(dt.acceptedMemberNames);
      if (aRes.changed) roomPatch.acceptedMemberNames = aRes.next;
      const dRes = updateNameList(dt.deniedMemberNames);
      if (dRes.changed) roomPatch.deniedMemberNames = dRes.next;
      const bRes = updateNameList(dt.blockedByNames);
      if (bRes.changed) roomPatch.blockedByNames = bRes.next;
      if (!dt.isGroup && oldLower && String(dt.name || '').trim().toLowerCase() === oldLower) {
        roomPatch.name = trimmedNew;
      }

      if (Object.keys(roomPatch).length > 0) {
        syncWrites.push(setDoc(doc(db, 'chat_rooms', d.id), roomPatch, { merge: true }).catch(() => {}));
      }

      const memberIds: string[] = Array.isArray(dt.memberIds) ? dt.memberIds.map(String) : [];
      const memberNames: string[] = Array.isArray(dt.memberNames) ? dt.memberNames.map(String) : [];
      const userLikelyInRoom =
        matchesUser(dt.createdById, dt.createdByName) ||
        (Boolean(profileId) && memberIds.includes(profileId)) ||
        (Boolean(oldLower) && memberNames.some((n) => n.trim().toLowerCase() === oldLower));

      if (userLikelyInRoom) {
        chatMessageSyncs.push(
          getDocs(collection(db, 'chat_rooms', d.id, 'messages'))
            .then((msgsSnap) => {
              msgsSnap.forEach((msgDoc) => {
                const msg = msgDoc.data() || {};
                const msgPatch: Record<string, any> = {};
                if (matchesUser(msg.senderId, msg.senderName)) {
                  msgPatch.senderName = trimmedNew;
                  if (profileId) msgPatch.senderId = profileId;
                  const nextAvJson = updateAvatarJsonName(msg.senderAvatarJson);
                  if (nextAvJson) msgPatch.senderAvatarJson = nextAvJson;
                }
                if (oldLower && String(msg.mapAuthor || '').trim().toLowerCase() === oldLower) {
                  msgPatch.mapAuthor = trimmedNew;
                }
                if (Object.keys(msgPatch).length > 0) {
                  syncWrites.push(
                    setDoc(
                      doc(db, 'chat_rooms', d.id, 'messages', msgDoc.id),
                      msgPatch,
                      { merge: true }
                    ).catch(() => {})
                  );
                }
              });
            })
            .catch(() => {})
        );
      }
    });

    devicesSnap?.forEach((d) => {
      const dt = d.data() || {};
      if (oldLower && String(dt.usernameLower || dt.username || '').trim().toLowerCase() === oldLower) {
        syncWrites.push(
          setDoc(
            doc(db, 'devices', d.id),
            { username: trimmedNew, usernameLower: newLower },
            { merge: true }
          ).catch(() => {})
        );
      }
    });

    feedbackSnap?.forEach((d) => {
      const dt = d.data() || {};
      if (matchesUser(dt.senderId, dt.senderName) && dt.senderName !== trimmedNew) {
        syncWrites.push(
          setDoc(
            doc(db, 'feedback', d.id),
            { senderName: trimmedNew, ...(profileId ? { senderId: profileId } : {}) },
            { merge: true }
          ).catch(() => {})
        );
      }
    });

    await Promise.allSettled([...forumAnswerSyncs, ...chatMessageSyncs]);
    await Promise.allSettled(syncWrites);

    if (oldLower && oldLower !== newLower) {
      try {
        const { postUsernameRenameNoticesInChatRooms } = await import('./chatService');
        await postUsernameRenameNoticesInChatRooms(oldUsername, trimmedNew, profileId, true);
      } catch {}
    }

    invalidateWorldsCache();
    invalidatePluginsCloudCache();

    window.dispatchEvent(new CustomEvent('cag_maps_updated'));
    window.dispatchEvent(new CustomEvent('cag_worlds_updated'));
    window.dispatchEvent(new CustomEvent('cag_plugin_update'));
    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));

    return { success: true, updatedMaps };
  } catch (err) {
    return {
      success: false,
      updatedMaps: 0,
      error: err instanceof Error ? err.message : 'Failed to update username and sync maps.',
    };
  }
}

export const DELETED_ACCOUNT_NAME = '{Deleted Account}';

export async function deleteMyAccount(
  onProgress?: AuthProgressCallback
): Promise<{ success: boolean; error?: string }> {
  const session = getStoredAuthSession();
  const profile = getMyProfile();
  const profileId = (session?.profileId || profile.id || '').trim();
  const oldUsername = (session?.username || profile.name || 'Player').trim() || 'Player';
  const oldLower = oldUsername.toLowerCase();
  const isLocal = isCurrentAccountLocal();
  const now = new Date().toISOString();

  if (!profileId) {
    return { success: false, error: 'No active account found.' };
  }

  try {
    onProgress?.(12, 'Removing World Records and keeping creations...');

    const { reattributeMapsAndClearWorldRecordsForDeletedAccount } = await import('./mapStorage');
    const { updateAllAddonsAuthor } = await import('./addonService');
    const { invalidateWorldsCache } = await import('./worldStorage');
    const { invalidatePluginsCloudCache } = await import('./pluginService');
    const { invalidateLeaderboardCache } = await import('./leaderboardService');
    const { postUsernameRenameNoticesInChatRooms } = await import('./chatService');

    await reattributeMapsAndClearWorldRecordsForDeletedAccount(
      oldUsername,
      profileId,
      !isLocal
    );

    if (!isLocal) {
      await updateAllAddonsAuthor(oldUsername, DELETED_ACCOUNT_NAME, profileId).catch(() => 0);
    }

    // Update local add-ons, worlds, plugins, sound tracks, and chat caches to {Deleted Account}
    try {
      for (const addonKey of ['cag_installed_addons_data', 'cag_cached_community_addons']) {
        const raw = localStorage.getItem(addonKey);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const next = parsed.map((ad: any) =>
            ad &&
            ((profileId && ad.authorId === profileId) ||
              (oldLower && String(ad.authorName || '').trim().toLowerCase() === oldLower))
              ? { ...ad, authorName: DELETED_ACCOUNT_NAME }
              : ad
          );
          localStorage.setItem(addonKey, JSON.stringify(next));
        }
      }
    } catch {}

    syncLocalCachesForUsernameChange(oldUsername, DELETED_ACCOUNT_NAME, profileId);

    const scrubbedAvatar: AvatarConfig = {
      name: DELETED_ACCOUNT_NAME,
      color: '#94a3b8',
      eyeStyle: 'normal',
      hat: 'none',
      trail: 'none',
    };
    const scrubbedAvatarJson = JSON.stringify(scrubbedAvatar);

    if (!isLocal) {
      onProgress?.(35, 'Keeping creations under {Deleted Account} and notifying chats...');

      const matchesUser = (idVal?: unknown, nameVal?: unknown): boolean => {
        const cid = String(idVal || '').trim();
        const cname = String(nameVal || '').trim().toLowerCase();
        return (Boolean(profileId) && cid === profileId) || (Boolean(oldLower) && cname === oldLower);
      };
      const updateNameList = (arr: unknown): { changed: boolean; next: string[] } => {
        if (!Array.isArray(arr)) return { changed: false, next: [] };
        let changed = false;
        const next: string[] = [];
        const seen = new Set<string>();
        for (const raw of arr) {
          const s = String(raw || '').trim();
          if (!s) continue;
          const mapped = oldLower && s.toLowerCase() === oldLower ? DELETED_ACCOUNT_NAME : s;
          if (mapped !== s) changed = true;
          const k = mapped.toLowerCase();
          if (!seen.has(k) || k === '{deleted account}') {
            seen.add(k);
            next.push(mapped);
          }
        }
        return { changed, next };
      };

      const syncWrites: Promise<unknown>[] = [];
      const [
        collabSnap,
        worldsSnap,
        pluginsSnap,
        soundsSnap,
        survivalSnap,
        modsSnap,
        standsSnap,
        giftsSnap,
        forumsSnap,
        chatSnap,
        devicesSnap,
        feedbackSnap,
        accountsSnapByPid,
        accountsSnapByName,
        playsByPid,
        playsByKey,
        playsByNameKey,
      ] = await Promise.all([
        getDocs(collection(db, 'map_collab')).catch(() => null),
        getDocs(collection(db, 'worlds')).catch(() => null),
        getDocs(collection(db, 'plugins')).catch(() => null),
        getDocs(collection(db, 'sound_tracks')).catch(() => null),
        getDocs(collection(db, 'survival_servers')).catch(() => null),
        getDocs(collection(db, 'survival_mods')).catch(() => null),
        getDocs(collection(db, 'market_stands')).catch(() => null),
        getDocs(collection(db, 'gifts')).catch(() => null),
        getDocs(collection(db, 'forums')).catch(() => null),
        getDocs(collection(db, 'chat_rooms')).catch(() => null),
        getDocs(collection(db, 'devices')).catch(() => null),
        getDocs(collection(db, 'feedback')).catch(() => null),
        getDocs(query(collection(db, 'accounts'), where('profileId', '==', profileId))).catch(() => null),
        getDocs(query(collection(db, 'accounts'), where('usernameLower', '==', oldLower))).catch(() => null),
        getDocs(query(collection(db, 'user_map_plays'), where('userId', '==', profileId))).catch(() => null),
        getDocs(query(collection(db, 'user_map_plays'), where('userKey', '==', profileId))).catch(() => null),
        getDocs(query(collection(db, 'user_map_plays'), where('userKey', '==', `name:${oldLower}`))).catch(() => null),
      ]);

      // Keep map_collab, worlds, plugins, sound_tracks, survival_servers, survival_mods, forums, feedback
      collabSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (matchesUser(dt.ownerId, dt.ownerName) && dt.ownerName !== DELETED_ACCOUNT_NAME) {
          syncWrites.push(
            setDoc(doc(db, 'map_collab', d.id), { ownerName: DELETED_ACCOUNT_NAME }, { merge: true }).catch(() => {})
          );
        }
      });

      worldsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (matchesUser(dt.authorId, dt.authorName) && dt.authorName !== DELETED_ACCOUNT_NAME) {
          syncWrites.push(
            setDoc(doc(db, 'worlds', d.id), { authorName: DELETED_ACCOUNT_NAME }, { merge: true }).catch(() => {})
          );
        }
      });

      pluginsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (matchesUser(dt.authorId, dt.authorName) && dt.authorName !== DELETED_ACCOUNT_NAME) {
          syncWrites.push(
            setDoc(doc(db, 'plugins', d.id), { authorName: DELETED_ACCOUNT_NAME }, { merge: true }).catch(() => {})
          );
        }
      });

      soundsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (matchesUser(dt.authorId, dt.authorName)) {
          let nextTrackJson = typeof dt.trackJson === 'string' ? dt.trackJson : undefined;
          if (nextTrackJson) {
            try {
              const parsed = JSON.parse(nextTrackJson);
              parsed.authorName = DELETED_ACCOUNT_NAME;
              nextTrackJson = JSON.stringify(parsed);
            } catch {}
          }
          syncWrites.push(
            setDoc(
              doc(db, 'sound_tracks', d.id),
              {
                authorName: DELETED_ACCOUNT_NAME,
                ...(nextTrackJson ? { trackJson: nextTrackJson } : {}),
              },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      survivalSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (matchesUser(dt.ownerId, dt.ownerName) && dt.ownerName !== DELETED_ACCOUNT_NAME) {
          syncWrites.push(
            setDoc(doc(db, 'survival_servers', d.id), { ownerName: DELETED_ACCOUNT_NAME }, { merge: true }).catch(() => {})
          );
        }
      });

      modsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (matchesUser(dt.authorId, dt.authorName) && dt.authorName !== DELETED_ACCOUNT_NAME) {
          syncWrites.push(
            setDoc(doc(db, 'survival_mods', d.id), { authorName: DELETED_ACCOUNT_NAME }, { merge: true }).catch(() => {})
          );
        }
      });

      const forumAnswerSyncs: Promise<void>[] = [];
      forumsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (matchesUser(dt.authorId, dt.authorName)) {
          syncWrites.push(
            setDoc(
              doc(db, 'forums', d.id),
              { authorName: DELETED_ACCOUNT_NAME, authorAvatarJson: scrubbedAvatarJson },
              { merge: true }
            ).catch(() => {})
          );
        }
        forumAnswerSyncs.push(
          getDocs(collection(db, 'forums', d.id, 'answers'))
            .then((ansSnap) => {
              ansSnap.forEach((ansDoc) => {
                const ans = ansDoc.data() || {};
                if (matchesUser(ans.authorId, ans.authorName)) {
                  syncWrites.push(
                    setDoc(
                      doc(db, 'forums', d.id, 'answers', ansDoc.id),
                      { authorName: DELETED_ACCOUNT_NAME, authorAvatarJson: scrubbedAvatarJson },
                      { merge: true }
                    ).catch(() => {})
                  );
                }
              });
            })
            .catch(() => {})
        );
      });

      feedbackSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (matchesUser(dt.senderId, dt.senderName) && dt.senderName !== DELETED_ACCOUNT_NAME) {
          syncWrites.push(
            setDoc(doc(db, 'feedback', d.id), { senderName: DELETED_ACCOUNT_NAME }, { merge: true }).catch(() => {})
          );
        }
      });

      // Rename inside chat_rooms & existing messages before posting the rename notice
      const chatMessageSyncs: Promise<void>[] = [];
      chatSnap?.forEach((d) => {
        const dt = d.data() || {};
        const roomPatch: Record<string, any> = {};
        if (matchesUser(dt.createdById, dt.createdByName) && dt.createdByName !== DELETED_ACCOUNT_NAME) {
          roomPatch.createdByName = DELETED_ACCOUNT_NAME;
        }
        if (
          matchesUser(dt.lastMessageSenderId, dt.lastMessageSenderName) &&
          dt.lastMessageSenderName !== DELETED_ACCOUNT_NAME
        ) {
          roomPatch.lastMessageSenderName = DELETED_ACCOUNT_NAME;
        }
        const mRes = updateNameList(dt.memberNames);
        if (mRes.changed) roomPatch.memberNames = mRes.next;
        const aRes = updateNameList(dt.acceptedMemberNames);
        if (aRes.changed) roomPatch.acceptedMemberNames = aRes.next;
        const dRes = updateNameList(dt.deniedMemberNames);
        if (dRes.changed) roomPatch.deniedMemberNames = dRes.next;
        const bRes = updateNameList(dt.blockedByNames);
        if (bRes.changed) roomPatch.blockedByNames = bRes.next;
        if (!dt.isGroup && oldLower && String(dt.name || '').trim().toLowerCase() === oldLower) {
          roomPatch.name = DELETED_ACCOUNT_NAME;
        }

        if (Object.keys(roomPatch).length > 0) {
          syncWrites.push(setDoc(doc(db, 'chat_rooms', d.id), roomPatch, { merge: true }).catch(() => {}));
        }

        const memberIds: string[] = Array.isArray(dt.memberIds) ? dt.memberIds.map(String) : [];
        const memberNames: string[] = Array.isArray(dt.memberNames) ? dt.memberNames.map(String) : [];
        const userLikelyInRoom =
          matchesUser(dt.createdById, dt.createdByName) ||
          (Boolean(profileId) && memberIds.includes(profileId)) ||
          (Boolean(oldLower) && memberNames.some((n) => n.trim().toLowerCase() === oldLower));

        if (userLikelyInRoom) {
          chatMessageSyncs.push(
            getDocs(collection(db, 'chat_rooms', d.id, 'messages'))
              .then((msgsSnap) => {
                msgsSnap.forEach((msgDoc) => {
                  const msg = msgDoc.data() || {};
                  const msgPatch: Record<string, any> = {};
                  if (matchesUser(msg.senderId, msg.senderName)) {
                    msgPatch.senderName = DELETED_ACCOUNT_NAME;
                    msgPatch.senderAvatarJson = scrubbedAvatarJson;
                  }
                  if (oldLower && String(msg.mapAuthor || '').trim().toLowerCase() === oldLower) {
                    msgPatch.mapAuthor = DELETED_ACCOUNT_NAME;
                  }
                  if (Object.keys(msgPatch).length > 0) {
                    syncWrites.push(
                      setDoc(
                        doc(db, 'chat_rooms', d.id, 'messages', msgDoc.id),
                        msgPatch,
                        { merge: true }
                      ).catch(() => {})
                    );
                  }
                });
              })
              .catch(() => {})
          );
        }
      });

      onProgress?.(60, 'Deleting pets, coins, shop stands and personal records...');

      // Delete market stand(s), parental controls, user_map_plays, gifts, devices
      const standIdsToDelete = new Set<string>([profileId]);
      standsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (d.id === profileId || matchesUser(dt.ownerId, dt.ownerName)) {
          standIdsToDelete.add(d.id);
        }
      });
      standIdsToDelete.forEach((sid) => {
        syncWrites.push(deleteDoc(doc(db, 'market_stands', sid)).catch(() => {}));
      });

      syncWrites.push(deleteDoc(doc(db, 'parental_controls', profileId)).catch(() => {}));

      const playIdsToDelete = new Set<string>();
      playsByPid?.forEach((d) => playIdsToDelete.add(d.id));
      playsByKey?.forEach((d) => playIdsToDelete.add(d.id));
      playsByNameKey?.forEach((d) => playIdsToDelete.add(d.id));
      playIdsToDelete.forEach((playId) => {
        syncWrites.push(deleteDoc(doc(db, 'user_map_plays', playId)).catch(() => {}));
      });

      giftsSnap?.forEach((d) => {
        const dt = d.data() || {};
        const isRecipient =
          matchesUser(dt.toUserId, dt.toUsername || dt.toUsernameLower);
        const isSenderUnclaimed =
          matchesUser(dt.fromUserId, dt.fromUsername) && dt.claimed !== true;
        if (isRecipient || isSenderUnclaimed) {
          syncWrites.push(deleteDoc(doc(db, 'gifts', d.id)).catch(() => {}));
        }
      });

      devicesSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (
          d.id === profileId ||
          (oldLower && String(dt.usernameLower || dt.username || '').trim().toLowerCase() === oldLower)
        ) {
          syncWrites.push(deleteDoc(doc(db, 'devices', d.id)).catch(() => {}));
        }
      });

      await Promise.allSettled([...forumAnswerSyncs, ...chatMessageSyncs]);
      await Promise.allSettled(syncWrites);

      // Post "<old name>" is now "{Deleted Account}" into every chat room the user is part of
      await postUsernameRenameNoticesInChatRooms(
        oldUsername,
        DELETED_ACCOUNT_NAME,
        profileId,
        true
      ).catch(() => 0);

      onProgress?.(82, 'Scrubbing profile and removing login access...');

      // Scrub profile document so it shows {Deleted Account} with zero pets/coins/cosmetics/stats
      await setDoc(doc(db, 'profiles', profileId), {
        id: profileId,
        name: DELETED_ACCOUNT_NAME,
        nameLower: '{deleted account}',
        avatarJson: scrubbedAvatarJson,
        isPublic: false,
        deleted: true,
        coins: 0,
        petsJson: '[]',
        equippedPetIdsJson: '[]',
        unlockedCosmeticsJson: '[]',
        starterClaimedIdsJson: '[]',
        starterChoiceCompleted: false,
        lastDailyRewardDay: '',
        lastDailyRewardAt: '',
        dailyStreak: 0,
        mapsCleared: 0,
        mapsCreated: 0,
        partiesPlayed: 0,
        partiesWon: 0,
        addonsCreated: 0,
        cubiomas2026Completed: false,
        feedPrefsJson: '{}',
        blockedChatUsersJson: '[]',
        seenUpdateIdsJson: '[]',
        avatarUpdatedAt: now,
        walletUpdatedAt: now,
        updatedAt: now,
      });

      // Delete all auth account docs so credentials/email/NovaID can no longer log in
      const accountIdsToDelete = new Set<string>([
        profileId,
        normalizeAccountId(oldUsername),
        ...(oldUsername ? [oldUsername] : []),
      ]);
      accountsSnapByPid?.forEach((d) => accountIdsToDelete.add(d.id));
      accountsSnapByName?.forEach((d) => {
        const dt = d.data() || {};
        if (!dt.profileId || dt.profileId === profileId) {
          accountIdsToDelete.add(d.id);
        }
      });
      await Promise.allSettled(
        Array.from(accountIdsToDelete)
          .filter(Boolean)
          .map((aid) => deleteDoc(doc(db, 'accounts', aid)).catch(() => {}))
      );
    } else {
      // Local account: still post rename notice in any local chats
      await postUsernameRenameNoticesInChatRooms(
        oldUsername,
        DELETED_ACCOUNT_NAME,
        profileId,
        false
      ).catch(() => 0);
    }

    onProgress?.(95, 'Clearing device session...');

    clearAvatarLocalDirty(profileId);
    clearWalletLocalDirty(profileId);

    const keysToRemove = [
      `cag_pet_wallet_v1_${profileId}`,
      `cag_user_map_plays_v1_${profileId}`,
      `cag_user_map_plays_v1_name:${oldLower}`,
      `cag_parental_control_v1_${profileId}`,
      `cag_my_feed_prefs_v1_${profileId}`,
      `cag_seen_updates_v1_${profileId}`,
      `cag_zubio_campaign_progress_${profileId}`,
      'cag_player_profile',
      'cag_player_avatar',
      'cag_party_player_id',
      'cag_my_creator_id',
      'cag_local_password_hash',
      'cag_account_email',
      'cag_pending_email_link',
      'cag_verified_email_reset',
      'cag_pending_email_link_error',
      'cag_pending_email_link_notice',
      'cag_local_cube_skin',
      'cag_owned_map_ids',
      'cag_blocked_chat_users_v1',
      'cag_liked_maps',
      'cag_liked_worlds',
      'cag_liked_addons',
      'cag_liked_plugins',
      'cag_world_progress',
      'cag_retro_campaign_progress',
    ];
    try {
      for (const k of keysToRemove) {
        localStorage.removeItem(k);
      }
    } catch {}

    await auth.signOut().catch(() => {});
    clearStoredAuthSession();

    invalidateWorldsCache();
    invalidatePluginsCloudCache();
    invalidateLeaderboardCache();

    window.dispatchEvent(new CustomEvent('cag_maps_updated'));
    window.dispatchEvent(new CustomEvent('cag_worlds_updated'));
    window.dispatchEvent(new CustomEvent('cag_plugin_update'));
    window.dispatchEvent(new CustomEvent('cag_wallet_update'));
    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));

    onProgress?.(100, 'Account deleted.');
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete account.',
    };
  }
}

export async function resolveAccountByUsernameOrEmail(
  identifierInput: string
): Promise<{ id: string; data: AccountRecord } | null> {
  const trimmed = identifierInput.trim();
  if (!trimmed) return null;

  if (trimmed.includes('@')) {
    const lowerEmail = trimmed.toLowerCase();
    const [lowerSnap, exactSnap] = await Promise.all([
      getDocs(query(collection(db, 'accounts'), where('email', '==', lowerEmail))).catch(() => null),
      lowerEmail !== trimmed
        ? getDocs(query(collection(db, 'accounts'), where('email', '==', trimmed))).catch(() => null)
        : Promise.resolve(null),
    ]);
    if (lowerSnap && !lowerSnap.empty) {
      const first = lowerSnap.docs[0];
      return { id: first.id, data: first.data() as AccountRecord };
    }
    if (exactSnap && !exactSnap.empty) {
      const first = exactSnap.docs[0];
      return { id: first.id, data: first.data() as AccountRecord };
    }
  }

  return resolveAccountRecord(trimmed);
}

export async function lookupUsernameEmailStatus(usernameInput: string): Promise<EmailStatusResult> {
  const trimmed = usernameInput.trim();
  if (!trimmed) {
    return { found: false, hasEmail: false, emailVerified: false };
  }
  try {
    const resolved = await resolveAccountByUsernameOrEmail(trimmed);
    if (!resolved) {
      return { found: false, hasEmail: false, emailVerified: false };
    }
    const email = (resolved.data.email || '').trim();
    return {
      found: true,
      username: resolved.data.username,
      profileId: resolved.data.profileId,
      hasEmail: Boolean(email),
      emailVerified: Boolean(resolved.data.emailVerified),
      maskedEmail: email ? maskEmailAddress(email) : undefined,
      email: email || undefined,
    };
  } catch {
    return { found: false, hasEmail: false, emailVerified: false };
  }
}

export async function getCurrentAccountEmailStatus(): Promise<EmailStatusResult> {
  const profile = getMyProfile();
  const profileId = profile.id;
  const username = profile.name || 'Player';
  if (isCurrentAccountLocal()) {
    return { found: false, username, profileId, hasEmail: false, emailVerified: false };
  }
  try {
    const [pidSnap, userSnap] = await Promise.all([
      getDoc(doc(db, 'accounts', profileId)).catch(() => null),
      getDoc(doc(db, 'accounts', normalizeAccountId(username))).catch(() => null),
    ]);
    const rec =
      (pidSnap?.exists() ? (pidSnap.data() as AccountRecord) : null) ||
      (userSnap?.exists() ? (userSnap.data() as AccountRecord) : null);

    const email = (rec?.email || localStorage.getItem('cag_account_email') || '').trim();
    return {
      found: Boolean(rec),
      username: rec?.username || username,
      profileId,
      hasEmail: Boolean(email),
      emailVerified: Boolean(rec?.emailVerified),
      maskedEmail: email ? maskEmailAddress(email) : undefined,
      email: email || undefined,
    };
  } catch {
    return { found: false, username, profileId, hasEmail: false, emailVerified: false };
  }
}

const PENDING_EMAIL_LINK_KEY = 'cag_pending_email_link';
const VERIFIED_RESET_EMAIL_KEY = 'cag_verified_email_reset';
const PENDING_EMAIL_LINK_ERROR_KEY = 'cag_pending_email_link_error';
const PENDING_EMAIL_LINK_NOTICE_KEY = 'cag_pending_email_link_notice';

function getAuthApiUrl(routePath: string): string {
  const configuredBase = String(
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || ''
  )
    .trim()
    .replace(/\/$/, '');
  return configuredBase ? `${configuredBase}${routePath}` : routePath;
}

async function trySendFirebaseVerificationLink(
  trimmedEmail: string,
  purpose: 'verify_email' | 'login_code' | 'password_reset',
  usernameHint?: string
): Promise<{ success: boolean; deliveryMethod?: 'firebase_link'; error?: string }> {
  try {
    const profile = getMyProfile();
    const redirectUrl = `${window.location.origin}${window.location.pathname}?cubioEmailAction=${encodeURIComponent(purpose)}`;
    localStorage.setItem(
      PENDING_EMAIL_LINK_KEY,
      JSON.stringify({
        email: trimmedEmail,
        purpose,
        username: usernameHint?.trim() || profile.name || '',
        profileId: profile.id,
        ts: Date.now(),
      })
    );
    await sendSignInLinkToEmail(auth, trimmedEmail, {
      url: redirectUrl,
      handleCodeInApp: true,
    });
    return { success: true, deliveryMethod: 'firebase_link' };
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';
    if (code === 'auth/operation-not-allowed') {
      return {
        success: false,
        error:
          'This site is running on static hosting without the email API server, and Firebase Email Link sign-in is not enabled in Firebase Console yet. Enable Email/Password -> Email link in Firebase Console or configure VITE_API_BASE_URL.',
      };
    }
    if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
      return {
        success: false,
        error:
          'Add this domain under Authorized domains in Firebase Console -> Authentication -> Settings so verification emails can be sent from static hosting.',
      };
    }
    if (code === 'auth/too-many-requests') {
      return {
        success: false,
        error: 'Too many verification requests. Please wait a few minutes and try again.',
      };
    }
    return {
      success: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : 'Could not send verification email from static hosting.',
    };
  }
}

export async function requestAccountEmailCode(
  emailInput: string,
  purpose: 'verify_email' | 'login_code' | 'password_reset',
  usernameHint?: string
): Promise<{ success: boolean; deliveryMethod?: 'code' | 'firebase_link'; error?: string }> {
  const trimmedEmail = emailInput.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
    return { success: false, error: 'Please enter a valid email address.' };
  }

  try {
    const response = await fetch(getAuthApiUrl('/api/auth/request-email-code'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: trimmedEmail,
        purpose,
        username: usernameHint?.trim() || undefined,
      }),
    });

    if (response.status === 404 || response.status === 405) {
      return await trySendFirebaseVerificationLink(trimmedEmail, purpose, usernameHint);
    }

    const rawText = await response.text().catch(() => '');
    let payload: { ok?: boolean; error?: string } = {};
    try {
      payload = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string }) : {};
    } catch {
      payload = {};
    }

    if (!response.ok || !payload.ok) {
      return {
        success: false,
        error:
          payload.error ||
          (response.status
            ? `Could not send verification code (HTTP ${response.status}).`
            : 'Could not send verification code.'),
      };
    }

    return { success: true, deliveryMethod: 'code' };
  } catch {
    return await trySendFirebaseVerificationLink(trimmedEmail, purpose, usernameHint);
  }
}

async function verifyCodeWithServer(
  emailInput: string,
  codeInput: string,
  purpose: 'verify_email' | 'login_code' | 'password_reset'
): Promise<{ success: boolean; error?: string }> {
  const trimmedEmail = emailInput.trim().toLowerCase();
  const trimmedCode = codeInput.trim().replace(/\s+/g, '');
  if (!trimmedCode || trimmedCode.length < 6) {
    return { success: false, error: 'Please enter the 6-digit verification code.' };
  }

  try {
    const response = await fetch(getAuthApiUrl('/api/auth/verify-email-code'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: trimmedEmail,
        code: trimmedCode,
        purpose,
      }),
    });

    if (response.status === 404 || response.status === 405) {
      return {
        success: false,
        error: '6-digit code verification requires the backend email API; use the verification link sent to your email instead.',
      };
    }

    const rawText = await response.text().catch(() => '');
    let payload: { ok?: boolean; error?: string } = {};
    try {
      payload = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string }) : {};
    } catch {
      payload = {};
    }

    if (!response.ok || !payload.ok) {
      return {
        success: false,
        error: payload.error || 'Invalid or expired verification code.',
      };
    }

    return { success: true };
  } catch {
    return {
      success: false,
      error: 'Unable to reach verification server.',
    };
  }
}

export async function verifyAndLinkAccountEmail(
  emailInput: string,
  codeInput: string
): Promise<{ success: boolean; email?: string; error?: string }> {
  const trimmedEmail = emailInput.trim().toLowerCase();
  const check = await verifyCodeWithServer(trimmedEmail, codeInput, 'verify_email');
  if (!check.success) {
    return check;
  }

  const profile = getMyProfile();
  const profileId = profile.id;
  const username = profile.name || 'Player';
  const userDocId = normalizeAccountId(username);
  const now = new Date().toISOString();

  try {
    const existingSnap = await getDoc(doc(db, 'accounts', profileId)).catch(() => null);
    const localHash = localStorage.getItem('cag_local_password_hash') || '';
    const existing = existingSnap?.exists() ? (existingSnap.data() as Partial<AccountRecord>) : {};

    const patch: Partial<AccountRecord> = {
      username: existing.username || username,
      usernameLower: (existing.username || username).toLowerCase(),
      profileId,
      passwordHash: existing.passwordHash || localHash,
      email: trimmedEmail,
      emailVerified: true,
      createdAt: existing.createdAt || now,
      updatedAt: now,
    };

    await setDoc(doc(db, 'accounts', profileId), patch, { merge: true });
    void userDocId;

    localStorage.setItem('cag_account_email', trimmedEmail);
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    return { success: true, email: trimmedEmail };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to link verified email.',
    };
  }
}

export async function resetAccountPasswordWithEmailCode(
  identifierInput: string,
  codeInput: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  if (!newPassword || newPassword.trim().length < 4) {
    return { success: false, error: 'New password must be at least 4 characters long.' };
  }

  const resolved = await resolveAccountByUsernameOrEmail(identifierInput);
  if (!resolved) {
    return { success: false, error: 'Account not found.' };
  }

  const data = resolved.data;
  if (!data.email || !data.emailVerified) {
    return {
      success: false,
      error: 'This account does not have a verified email linked yet. Link and verify an email first.',
    };
  }

  const verifyRes = await verifyCodeWithServer(data.email, codeInput, 'password_reset');
  if (!verifyRes.success) {
    return verifyRes;
  }

  try {
    const passwordHash = await hashPassword(newPassword);
    const now = new Date().toISOString();

    await setDoc(
      doc(db, 'accounts', data.profileId),
      { passwordHash, updatedAt: now },
      { merge: true }
    );

    const currentProfile = getMyProfile();
    if (currentProfile.id === data.profileId) {
      localStorage.setItem('cag_local_password_hash', passwordHash);
      saveStoredAuthSession({
        username: data.username,
        profileId: data.profileId,
        hasPassword: true,
        authenticated: true,
      });
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update password.',
    };
  }
}

export async function loginWithEmailCode(
  usernameInput: string,
  codeInput: string,
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const trimmedUser = usernameInput.trim();
  if (!trimmedUser) {
    return { success: false, error: 'Please enter your username.' };
  }

  try {
    onProgress?.(18, 'Looking up account...');
    const resolved = await resolveAccountByUsernameOrEmail(trimmedUser);
    if (!resolved) {
      return { success: false, error: 'Account not found.' };
    }

    const data = resolved.data;
    if (!data.email) {
      return {
        success: false,
        error: 'No email is linked to this account.',
      };
    }

    onProgress?.(40, 'Verifying one-time code...');
    const verifyRes = await verifyCodeWithServer(data.email, codeInput, 'login_code');
    if (!verifyRes.success) {
      return { success: false, error: verifyRes.error };
    }

    onProgress?.(65, 'Loading profile, coins & maps...');
    const profileId = data.profileId;

    const [profileSnap] = await Promise.all([
      getDoc(doc(db, 'profiles', profileId)),
      import('./mapStorage')
        .then(({ syncUserOwnedMapsFromCloud }) => syncUserOwnedMapsFromCloud(profileId, data.username))
        .catch(() => []),
    ]);

    let loadedProfile: PlayerProfile;
    if (profileSnap.exists()) {
      const pData = profileSnap.data();
      let avatar: AvatarConfig = {
        name: data.username,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      };
      try {
        if (pData.avatarJson) avatar = JSON.parse(pData.avatarJson);
      } catch {}
      avatar = attachLocalSkinToAvatar({ ...stripLocalSkinFromAvatar(avatar), name: data.username });

      const avatarTs = String(pData.avatarUpdatedAt || pData.updatedAt || new Date().toISOString());
      loadedProfile = {
        id: profileId,
        name: data.username,
        avatar,
        isPublic: pData.isPublic !== undefined ? Boolean(pData.isPublic) : true,
        mapsCleared: Number(pData.mapsCleared || 0),
        mapsCreated: Number(pData.mapsCreated || 0),
        partiesPlayed: Number(pData.partiesPlayed || 0),
        partiesWon: Number(pData.partiesWon || 0),
        addonsCreated: Number(pData.addonsCreated || 0),
        avatarUpdatedAt: avatarTs,
        updatedAt: String(pData.updatedAt || avatarTs),
      };
      setLastSyncedAvatarMeta(profileId, Date.parse(avatarTs) || 0, pData.avatarWriterId ? String(pData.avatarWriterId) : undefined);
    } else {
      const nowIso = new Date().toISOString();
      loadedProfile = {
        id: profileId,
        name: data.username,
        avatar: attachLocalSkinToAvatar({
          name: data.username,
          color: '#ffffff',
          eyeStyle: 'normal',
          hat: 'none',
          trail: 'none',
        }),
        isPublic: true,
        mapsCleared: 0,
        mapsCreated: 0,
        partiesPlayed: 0,
        partiesWon: 0,
        addonsCreated: 0,
        avatarUpdatedAt: nowIso,
        updatedAt: nowIso,
      };
    }

    clearAvatarLocalDirty(profileId);
    clearWalletLocalDirty(profileId);
    localStorage.setItem('cag_party_player_id', profileId);
    localStorage.setItem('cag_my_creator_id', profileId);
    localStorage.setItem('cag_player_profile', JSON.stringify(loadedProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(loadedProfile.avatar));
    if (data.email) {
      localStorage.setItem('cag_account_email', data.email);
    }

    saveStoredAuthSession({
      username: data.username,
      profileId,
      hasPassword: Boolean(data.passwordHash),
      authenticated: true,
    });

    onProgress?.(88, 'Syncing pets & coins...');
    try {
      const { syncPetWalletFromCloud } = await import('./petService');
      await syncPetWalletFromCloud();
    } catch {}

    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    onProgress?.(100, 'Signed in!');

    return { success: true, profile: loadedProfile };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'One-time code login failed.',
    };
  }
}

export function getPendingVerifiedResetEmail(): string {
  try {
    return sessionStorage.getItem(VERIFIED_RESET_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

export function clearPendingVerifiedResetEmail() {
  try {
    sessionStorage.removeItem(VERIFIED_RESET_EMAIL_KEY);
  } catch {}
}

export function consumePendingEmailLinkError(): string {
  try {
    const msg = sessionStorage.getItem(PENDING_EMAIL_LINK_ERROR_KEY) || '';
    if (msg) sessionStorage.removeItem(PENDING_EMAIL_LINK_ERROR_KEY);
    return msg;
  } catch {
    return '';
  }
}

export function consumePendingEmailLinkNotice(): string {
  try {
    const msg = sessionStorage.getItem(PENDING_EMAIL_LINK_NOTICE_KEY) || '';
    if (msg) sessionStorage.removeItem(PENDING_EMAIL_LINK_NOTICE_KEY);
    return msg;
  } catch {
    return '';
  }
}

export async function resetAccountPasswordViaEmailLink(
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const verifiedEmail = getPendingVerifiedResetEmail().trim().toLowerCase();
  if (!verifiedEmail) {
    return { success: false, error: 'Email verification link session expired. Request a new link.' };
  }
  if (!newPassword || newPassword.trim().length < 4) {
    return { success: false, error: 'New password must be at least 4 characters long.' };
  }

  const resolved = await resolveAccountByUsernameOrEmail(verifiedEmail);
  if (!resolved) {
    return { success: false, error: 'Account not found.' };
  }
  const data = resolved.data;
  try {
    const passwordHash = await hashPassword(newPassword);
    const now = new Date().toISOString();

    await setDoc(doc(db, 'accounts', data.profileId), { passwordHash, updatedAt: now }, { merge: true });

    const currentProfile = getMyProfile();
    if (currentProfile.id === data.profileId) {
      localStorage.setItem('cag_local_password_hash', passwordHash);
      saveStoredAuthSession({
        username: data.username,
        profileId: data.profileId,
        hasPassword: true,
        authenticated: true,
      });
    }
    clearPendingVerifiedResetEmail();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update password.',
    };
  }
}

export async function completePendingFirebaseEmailLink(): Promise<{
  handled: boolean;
  purpose?: 'verify_email' | 'login_code' | 'password_reset';
  email?: string;
  error?: string;
}> {
  if (typeof window === 'undefined') return { handled: false };
  const href = window.location.href;
  if (!isSignInWithEmailLink(auth, href)) {
    return { handled: false };
  }

  let pendingRaw = '';
  try {
    pendingRaw = localStorage.getItem(PENDING_EMAIL_LINK_KEY) || '';
  } catch {}
  let pending: {
    email?: string;
    purpose?: 'verify_email' | 'login_code' | 'password_reset';
    username?: string;
    profileId?: string;
  } = {};
  try {
    if (pendingRaw) pending = JSON.parse(pendingRaw);
  } catch {}

  const urlObj = new URL(href);
  const urlAction = urlObj.searchParams.get('cubioEmailAction');
  const purpose: 'verify_email' | 'login_code' | 'password_reset' =
    urlAction === 'login_code' || pending.purpose === 'login_code'
      ? 'login_code'
      : urlAction === 'password_reset' || pending.purpose === 'password_reset'
        ? 'password_reset'
        : 'verify_email';

  const email = (pending.email || localStorage.getItem('cag_account_email') || '').trim().toLowerCase();
  if (!email) {
    const error = 'Please reopen the verification link on the same browser you requested it from.';
    try {
      sessionStorage.setItem(PENDING_EMAIL_LINK_ERROR_KEY, error);
    } catch {}
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    return {
      handled: true,
      purpose,
      error,
    };
  }

  try {
    await signInWithEmailLink(auth, email, href);
    try {
      localStorage.removeItem(PENDING_EMAIL_LINK_KEY);
    } catch {}
    // Strip Firebase oobCode parameters cleanly from URL
    for (const param of ['apiKey', 'oobCode', 'mode', 'lang', 'continueUrl', 'cubioEmailAction']) {
      urlObj.searchParams.delete(param);
    }
    try {
      window.history.replaceState(null, '', urlObj.pathname + urlObj.search + urlObj.hash);
    } catch {}

    if (purpose === 'verify_email') {
      const profile = getMyProfile();
      const profileId = pending.profileId || profile.id;
      const username = pending.username || profile.name || 'Player';
      const userDocId = normalizeAccountId(username);
      const now = new Date().toISOString();
      const existingSnap = await getDoc(doc(db, 'accounts', profileId)).catch(() => null);
      const localHash = localStorage.getItem('cag_local_password_hash') || '';
      const existing = existingSnap?.exists() ? (existingSnap.data() as Partial<AccountRecord>) : {};

      const patch: Partial<AccountRecord> = {
        username: existing.username || username,
        usernameLower: (existing.username || username).toLowerCase(),
        profileId,
        passwordHash: existing.passwordHash || localHash,
        email,
        emailVerified: true,
        createdAt: existing.createdAt || now,
        updatedAt: now,
      };
      await setDoc(doc(db, 'accounts', profileId), patch, { merge: true });
      void userDocId;
      localStorage.setItem('cag_account_email', email);
      try {
        sessionStorage.setItem(
          PENDING_EMAIL_LINK_NOTICE_KEY,
          `Email ${email} is now verified and linked to your account.`
        );
      } catch {}
      window.dispatchEvent(new CustomEvent('cag_auth_changed'));
      return { handled: true, purpose, email };
    }

    if (purpose === 'login_code') {
      const resolved = await resolveAccountByUsernameOrEmail(pending.username || email);
      if (!resolved) {
        return { handled: true, purpose, error: 'No account was found for that email.' };
      }
      const data = resolved.data;
      const profileId = data.profileId;
      const [profileSnap] = await Promise.all([
        getDoc(doc(db, 'profiles', profileId)),
        import('./mapStorage')
          .then(({ syncUserOwnedMapsFromCloud }) => syncUserOwnedMapsFromCloud(profileId, data.username))
          .catch(() => []),
      ]);
      const pData = profileSnap.exists() ? profileSnap.data() : {};
      let avatar: AvatarConfig = {
        name: data.username,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      };
      try {
        if (pData.avatarJson) avatar = JSON.parse(String(pData.avatarJson));
      } catch {}
      avatar = attachLocalSkinToAvatar({ ...stripLocalSkinFromAvatar(avatar), name: data.username });

      const avatarTs = String(pData.avatarUpdatedAt || pData.updatedAt || new Date().toISOString());
      const loadedProfile: PlayerProfile = {
        id: profileId,
        name: data.username,
        avatar,
        isPublic: pData.isPublic !== undefined ? Boolean(pData.isPublic) : true,
        mapsCleared: Number(pData.mapsCleared || 0),
        mapsCreated: Number(pData.mapsCreated || 0),
        partiesPlayed: Number(pData.partiesPlayed || 0),
        partiesWon: Number(pData.partiesWon || 0),
        addonsCreated: Number(pData.addonsCreated || 0),
        avatarUpdatedAt: avatarTs,
        updatedAt: String(pData.updatedAt || avatarTs),
      };
      if (profileSnap.exists()) {
        setLastSyncedAvatarMeta(profileId, Date.parse(avatarTs) || 0, pData.avatarWriterId ? String(pData.avatarWriterId) : undefined);
      }
      clearAvatarLocalDirty(profileId);
      clearWalletLocalDirty(profileId);
      localStorage.setItem('cag_party_player_id', profileId);
      localStorage.setItem('cag_my_creator_id', profileId);
      localStorage.setItem('cag_player_profile', JSON.stringify(loadedProfile));
      localStorage.setItem('cag_player_avatar', JSON.stringify(loadedProfile.avatar));
      localStorage.setItem('cag_account_email', email);
      saveStoredAuthSession({
        username: data.username,
        profileId,
        hasPassword: Boolean(data.passwordHash),
        authenticated: true,
      });
      try {
        const { syncPetWalletFromCloud } = await import('./petService');
        await syncPetWalletFromCloud();
      } catch {}
      window.dispatchEvent(new CustomEvent('cag_profile_update'));
      window.dispatchEvent(new CustomEvent('cag_auth_changed'));
      return { handled: true, purpose, email };
    }

    try {
      sessionStorage.setItem(VERIFIED_RESET_EMAIL_KEY, email);
    } catch {}
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    return { handled: true, purpose: 'password_reset', email };
  } catch (err) {
    const error = err instanceof Error ? err.message : 'Email link verification failed or expired.';
    try {
      sessionStorage.setItem(PENDING_EMAIL_LINK_ERROR_KEY, error);
    } catch {}
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    return {
      handled: true,
      purpose,
      error,
    };
  }
}

// Trigger Firebase Authentication password reset email flow
export async function sendAccountPasswordResetEmail(
  emailInput: string
): Promise<{ success: boolean; error?: string }> {
  const trimmedEmail = emailInput.trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
    return { success: false, error: 'Please enter a valid email address.' };
  }

  try {
    await sendPasswordResetEmail(auth, trimmedEmail);
    return { success: true };
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';

    if (code === 'auth/invalid-email') {
      return { success: false, error: 'That email address does not look valid.' };
    }
    if (code === 'auth/user-not-found') {
      return { success: false, error: 'No Firebase account was found for that email address.' };
    }
    if (code === 'auth/too-many-requests') {
      return { success: false, error: 'Too many reset attempts. Please wait a few minutes and try again.' };
    }
    if (code === 'auth/operation-not-allowed') {
      return {
        success: false,
        error: 'Email/Password authentication is not enabled in the Firebase Console yet.',
      };
    }

    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to send password reset email.',
    };
  }
}

// Shared helper for federated Firebase Auth pop-up sign-in (Google, Apple Game Center, Microsoft)
async function signInWithFederatedProvider(
  providerKey: Exclude<AuthProviderType, 'password'>,
  providerLabel: string,
  idPrefix: string,
  authProvider: GoogleAuthProvider | OAuthProvider,
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  try {
    onProgress?.(18, `Connecting to ${providerLabel}...`);
    const credential = await signInWithPopup(auth, authProvider);
    const user = credential.user;
    const profileId = `${idPrefix}_${user.uid}`;
    const rawDisplay = (user.displayName || user.email?.split('@')[0] || 'Player').trim();
    const cleanedDisplay = rawDisplay.replace(/cubio/gi, '').trim().slice(0, MAX_USERNAME_LENGTH);
    const fallbackName = cleanedDisplay.length >= 2 ? cleanedDisplay : 'Player';
    const now = new Date().toISOString();

    onProgress?.(48, 'Loading profile...');
    let loadedProfile: PlayerProfile | null = null;

    try {
      const profileSnap = await getDoc(doc(db, 'profiles', profileId));
      if (profileSnap.exists()) {
        const pData = profileSnap.data();
        const resolvedName = String(pData.name || fallbackName).trim() || fallbackName;
        let avatar: AvatarConfig = {
          name: resolvedName,
          color: '#ffffff',
          eyeStyle: 'normal',
          hat: 'none',
          trail: 'none',
        };
        try {
          if (pData.avatarJson) avatar = JSON.parse(pData.avatarJson);
        } catch {}

        const avatarTs = String(pData.avatarUpdatedAt || pData.updatedAt || now);
        loadedProfile = {
          id: profileId,
          name: resolvedName,
          avatar: attachLocalSkinToAvatar(stripLocalSkinFromAvatar(avatar)),
          isPublic: pData.isPublic !== undefined ? Boolean(pData.isPublic) : true,
          mapsCleared: Number(pData.mapsCleared || 0),
          mapsCreated: Number(pData.mapsCreated || 0),
          partiesPlayed: Number(pData.partiesPlayed || 0),
          partiesWon: Number(pData.partiesWon || 0),
          addonsCreated: Number(pData.addonsCreated || 0),
          avatarUpdatedAt: avatarTs,
          updatedAt: String(pData.updatedAt || avatarTs),
        };
        setLastSyncedAvatarMeta(profileId, Date.parse(avatarTs) || 0, pData.avatarWriterId ? String(pData.avatarWriterId) : undefined);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `profiles/${profileId}`);
    }

    if (!loadedProfile) {
      const defaultAvatar: AvatarConfig = attachLocalSkinToAvatar({
        name: fallbackName,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      });

      loadedProfile = {
        id: profileId,
        name: fallbackName,
        avatar: defaultAvatar,
        isPublic: true,
        mapsCleared: 0,
        mapsCreated: 0,
        partiesPlayed: 0,
        partiesWon: 0,
        addonsCreated: 0,
        avatarUpdatedAt: now,
        updatedAt: now,
      };

      try {
        const cloudSafeAvatarJson = JSON.stringify(stripLocalSkinFromAvatar(loadedProfile.avatar));
        const accountData: AccountRecord & { avatarJson: string } = {
          username: loadedProfile.name,
          usernameLower: loadedProfile.name.toLowerCase(),
          passwordHash: '',
          profileId,
          email: user.email || '',
          provider: providerKey,
          avatarJson: cloudSafeAvatarJson,
          createdAt: now,
          updatedAt: now,
        };
        await Promise.all([
          setDoc(doc(db, 'profiles', profileId), {
            id: profileId,
            name: loadedProfile.name,
            nameLower: loadedProfile.name.toLowerCase(),
            avatarJson: cloudSafeAvatarJson,
            isPublic: true,
            mapsCleared: 0,
            mapsCreated: 0,
            partiesPlayed: 0,
            partiesWon: 0,
            addonsCreated: 0,
            avatarUpdatedAt: now,
            createdAt: now,
            updatedAt: now,
          }),
          setDoc(doc(db, 'accounts', profileId), accountData, { merge: true }),
        ]);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `profiles/${profileId}`);
      }
    } else {
      try {
        await setDoc(
          doc(db, 'accounts', profileId),
          {
            username: loadedProfile.name,
            usernameLower: loadedProfile.name.toLowerCase(),
            profileId,
            email: user.email || '',
            provider: providerKey,
            avatarJson: JSON.stringify(stripLocalSkinFromAvatar(loadedProfile.avatar)),
            updatedAt: now,
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `accounts/${profileId}`);
      }
    }

    clearAvatarLocalDirty(profileId);
    clearWalletLocalDirty(profileId);
    localStorage.setItem('cag_party_player_id', profileId);
    localStorage.setItem('cag_my_creator_id', profileId);
    localStorage.setItem('cag_player_profile', JSON.stringify(loadedProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(loadedProfile.avatar));

    saveStoredAuthSession({
      username: loadedProfile.name,
      profileId,
      hasPassword: true,
      authenticated: true,
      authProvider: providerKey,
    });

    onProgress?.(78, 'Syncing maps, pets & coins...');
    await Promise.all([
      import('./mapStorage')
        .then(({ syncUserOwnedMapsFromCloud }) => syncUserOwnedMapsFromCloud(profileId, loadedProfile!.name))
        .catch(() => []),
      import('./petService')
        .then(({ syncPetWalletFromCloud }) => syncPetWalletFromCloud())
        .catch(() => null),
    ]);

    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    onProgress?.(100, 'Signed in!');

    return { success: true, profile: loadedProfile };
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { success: false, error: `${providerLabel} sign-in was cancelled.` };
    }
    if (code === 'auth/popup-blocked') {
      return {
        success: false,
        error: 'Pop-up was blocked by your browser. Please allow pop-ups and try again.',
      };
    }
    if (code === 'auth/operation-not-allowed') {
      return {
        success: false,
        error: `${providerLabel} sign-in is not enabled in the Firebase Console yet.`,
      };
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        success: false,
        error: `This domain is not authorized for ${providerLabel} sign-in in Firebase Console.`,
      };
    }
    if (code === 'auth/account-exists-with-different-credential') {
      return {
        success: false,
        error: 'An account already exists with this email using a different sign-in method.',
      };
    }

    return {
      success: false,
      error: err instanceof Error ? err.message : `${providerLabel} sign-in failed. Please try again.`,
    };
  }
}

// Sign in with Google via Firebase Authentication popup
export async function signInWithGoogleAccount(
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithFederatedProvider('google', 'Google', 'g', provider, onProgress);
}

// Sign in with Apple Game Center (uses Apple OAuth provider on web via Firebase Auth)
export async function signInWithAppleGameCenterAccount(
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const provider = new OAuthProvider('apple.com');
  provider.addScope('email');
  provider.addScope('name');
  return signInWithFederatedProvider('apple', 'Apple Game Center', 'gc', provider, onProgress);
}

// Sign in with Microsoft via Firebase Authentication popup
export async function signInWithMicrosoftAccount(
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const provider = new OAuthProvider('microsoft.com');
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithFederatedProvider('microsoft', 'Microsoft', 'ms', provider, onProgress);
}

export interface NovaIdUserInfo {
  username: string;
  displayName: string;
  grantId: string;
  scopes: string;
  verifiedAt: number;
}

export interface NovaIdLinkStatus {
  linked: boolean;
  novaidUsername?: string;
  novaidDisplayName?: string;
}

const PENDING_NOVAID_ERROR_KEY = 'cag_pending_novaid_error';
const PENDING_NOVAID_NOTICE_KEY = 'cag_pending_novaid_notice';
const PENDING_NOVAID_LINK_PROFILE_KEY = 'cag_pending_novaid_link_profile';

export function consumePendingNovaIdError(): string {
  try {
    const msg = sessionStorage.getItem(PENDING_NOVAID_ERROR_KEY) || '';
    if (msg) sessionStorage.removeItem(PENDING_NOVAID_ERROR_KEY);
    return msg;
  } catch {
    return '';
  }
}

export function consumePendingNovaIdNotice(): string {
  try {
    const msg = sessionStorage.getItem(PENDING_NOVAID_NOTICE_KEY) || '';
    if (msg) sessionStorage.removeItem(PENDING_NOVAID_NOTICE_KEY);
    return msg;
  } catch {
    return '';
  }
}

const NOVAID_CLIENT_STATE_STORAGE_KEY = 'cag_novaid_oauth_state';
const NOVAID_CLIENT_STATE_COOKIE_NAME = 'novaid_client_state';

function generateNovaIdRandomState(): string {
  const bytes = new Uint8Array(24);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateNovaIdRequestId(): string {
  if (typeof window !== 'undefined' && window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  return generateNovaIdRandomState();
}

export function buildNovaIdRequestAuthorizeUrl(requestId: string): string {
  const appUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin.replace(/\/+$/, '')
      : '';
  return (
    `https://novaid.ai.studio/?mode=authorize` +
    `&appName=${encodeURIComponent('Cubio')}` +
    `&appUrl=${encodeURIComponent(appUrl)}` +
    `&scopes=NovaID%20Username,Display%20Name` +
    `&requestId=${encodeURIComponent(requestId)}`
  );
}

export function createNovaIdRequestSession(): { requestId: string; url: string } {
  const requestId = generateNovaIdRequestId();
  return {
    requestId,
    url: buildNovaIdRequestAuthorizeUrl(requestId),
  };
}

export async function pollNovaIdAuthorizationStatus(requestId: string): Promise<
  | { status: 'pending' }
  | { status: 'denied' }
  | { status: 'approved'; user: NovaIdUserInfo }
  | { status: 'error'; error: string }
> {
  try {
    const resp = await fetch(`/api/auth/novaid/poll?requestId=${encodeURIComponent(requestId)}`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    const data = await resp.json().catch(() => null);
    if (!data || typeof data.status !== 'string') {
      return { status: 'pending' };
    }
    if (data.status === 'approved' && data.user) {
      return { status: 'approved', user: data.user as NovaIdUserInfo };
    }
    if (data.status === 'denied') {
      return { status: 'denied' };
    }
    if (data.status === 'error') {
      return {
        status: 'error',
        error: String(data.error || 'NovaID verification failed.'),
      };
    }
    return { status: 'pending' };
  } catch {
    return { status: 'pending' };
  }
}

export function buildNovaIdAuthorizeUrlWithState(state: string): string {
  const appUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin.replace(/\/+$/, '')
      : '';
  const redirectUri = `${appUrl}/auth/novaid-callback`;
  return (
    `https://novaid.ai.studio/?mode=authorize` +
    `&appName=${encodeURIComponent('Cubio')}` +
    `&appUrl=${encodeURIComponent(appUrl)}` +
    `&scopes=NovaID%20Username,Display%20Name` +
    `&redirectUri=${encodeURIComponent(redirectUri)}` +
    `&state=${encodeURIComponent(state)}`
  );
}

export function buildNovaIdAuthorizePreviewUrl(): string {
  return buildNovaIdAuthorizeUrlWithState(generateNovaIdRandomState());
}

export function prepareNovaIdAuthorizeUrl(linkProfileId?: string | null): {
  url: string;
  state: string;
} {
  const state = generateNovaIdRandomState();
  const payload = JSON.stringify({ state, expiresAt: Date.now() + 10 * 60 * 1000 });
  try {
    sessionStorage.setItem(NOVAID_CLIENT_STATE_STORAGE_KEY, payload);
  } catch {}
  try {
    localStorage.setItem(NOVAID_CLIENT_STATE_STORAGE_KEY, payload);
  } catch {}
  try {
    if (typeof document !== 'undefined') {
      const isHttps = typeof window !== 'undefined' && window.location?.protocol === 'https:';
      const cookieAttrs = isHttps
        ? 'Path=/; Max-Age=600; Secure; SameSite=None'
        : 'Path=/; Max-Age=600; SameSite=Lax';
      document.cookie = `${NOVAID_CLIENT_STATE_COOKIE_NAME}=${encodeURIComponent(state)}; ${cookieAttrs}`;
    }
  } catch {}

  setPendingNovaIdLinkProfile(linkProfileId || null);
  return {
    url: buildNovaIdAuthorizeUrlWithState(state),
    state,
  };
}

export function verifyAndConsumeClientNovaIdState(incomingState: string | undefined): boolean {
  let savedRaw = '';
  try {
    savedRaw = sessionStorage.getItem(NOVAID_CLIENT_STATE_STORAGE_KEY) || '';
    sessionStorage.removeItem(NOVAID_CLIENT_STATE_STORAGE_KEY);
  } catch {}
  try {
    if (!savedRaw) {
      savedRaw = localStorage.getItem(NOVAID_CLIENT_STATE_STORAGE_KEY) || '';
    }
    localStorage.removeItem(NOVAID_CLIENT_STATE_STORAGE_KEY);
  } catch {}

  if (!savedRaw) {
    // Partitioned iframe vs top-level navigation may isolate storage; server already checked cookie + signature.
    return true;
  }

  try {
    const parsed = JSON.parse(savedRaw) as { state?: string; expiresAt?: number };
    if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
      return false;
    }
    const expected = String(parsed.state || '').trim();
    if (!expected) return true;
    return Boolean(incomingState && incomingState.trim() === expected);
  } catch {
    return true;
  }
}

export function setPendingNovaIdLinkProfile(profileId: string | null) {
  try {
    if (profileId) {
      sessionStorage.setItem(PENDING_NOVAID_LINK_PROFILE_KEY, profileId);
      localStorage.setItem(PENDING_NOVAID_LINK_PROFILE_KEY, profileId);
    } else {
      sessionStorage.removeItem(PENDING_NOVAID_LINK_PROFILE_KEY);
      localStorage.removeItem(PENDING_NOVAID_LINK_PROFILE_KEY);
    }
  } catch {}
}

export async function getCurrentAccountNovaIdStatus(): Promise<NovaIdLinkStatus> {
  if (isCurrentAccountLocal()) {
    return { linked: false };
  }
  const profile = getMyProfile();
  if (!profile?.id) {
    return { linked: false };
  }
  try {
    const snap = await getDoc(doc(db, 'accounts', profile.id));
    if (snap.exists()) {
      const data = snap.data() as AccountRecord;
      const username = String(data.novaidUsername || '').trim();
      if (username) {
        return {
          linked: true,
          novaidUsername: username,
          novaidDisplayName: String(data.novaidDisplayName || '').trim() || undefined,
        };
      }
    }
  } catch {}
  return { linked: false };
}

export async function fetchNovaIdSessionStatus(): Promise<{
  authenticated: boolean;
  user: NovaIdUserInfo | null;
}> {
  const resp = await fetch('/api/auth/novaid/status', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  if (!resp.ok) {
    return { authenticated: false, user: null };
  }
  const data = await resp.json().catch(() => null);
  if (data?.authenticated && data?.user) {
    return { authenticated: true, user: data.user as NovaIdUserInfo };
  }
  return { authenticated: false, user: null };
}

export async function logoutNovaIdSession(): Promise<void> {
  await fetch('/api/auth/novaid/logout', {
    method: 'POST',
    credentials: 'include',
  }).catch(() => {});
}

export async function linkNovaIdToCurrentAccount(
  novaUser: NovaIdUserInfo,
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  status?: NovaIdLinkStatus;
  error?: string;
}> {
  try {
    if (isCurrentAccountLocal()) {
      return {
        success: false,
        error: 'Local accounts cannot link a NovaID. Create or sign in to a cloud account first.',
      };
    }

    const profile = getMyProfile();
    const session = getStoredAuthSession();
    if (!profile?.id || !session?.authenticated) {
      return {
        success: false,
        error: 'Sign in to an existing Cubio account before adding a NovaID.',
      };
    }

    const cleanedNovaUsername = novaUser.username.trim();
    if (!cleanedNovaUsername) {
      return { success: false, error: 'NovaID did not return a username.' };
    }
    const novaidLower = cleanedNovaUsername.toLowerCase();
    const now = new Date().toISOString();

    onProgress?.(60, 'Checking NovaID link availability...');
    const [lowerSnap, exactSnap] = await Promise.all([
      getDocs(query(collection(db, 'accounts'), where('novaidUsernameLower', '==', novaidLower))).catch(
        () => null
      ),
      getDocs(query(collection(db, 'accounts'), where('novaidUsername', '==', cleanedNovaUsername))).catch(
        () => null
      ),
    ]);

    const seenDocIds = new Set<string>();
    const conflicts: { docId: string; profileId: string }[] = [];
    for (const snap of [lowerSnap, exactSnap]) {
      if (!snap) continue;
      for (const d of snap.docs) {
        if (seenDocIds.has(d.id)) continue;
        seenDocIds.add(d.id);
        const data = d.data() as AccountRecord;
        const targetProfileId = String(data.profileId || d.id);
        if (d.id !== profile.id && targetProfileId !== profile.id) {
          conflicts.push({ docId: d.id, profileId: targetProfileId });
        }
      }
    }

    const autoNovaDocId = `novaid_${normalizeAccountId(cleanedNovaUsername)}`;
    for (const conflict of conflicts) {
      if (conflict.docId !== autoNovaDocId) {
        return {
          success: false,
          error: `NovaID @${cleanedNovaUsername} is already linked to another Cubio account. Unlink it there first.`,
        };
      }
    }

    // Clear binding from any auto-created standalone NovaID stub after proving ownership via OAuth
    for (const conflict of conflicts) {
      if (conflict.docId === autoNovaDocId) {
        await setDoc(
          doc(db, 'accounts', conflict.docId),
          {
            novaidUsername: '',
            novaidUsernameLower: '',
            novaidDisplayName: '',
            novaidGrantId: '',
            updatedAt: now,
          },
          { merge: true }
        ).catch(() => {});
      }
    }

    onProgress?.(82, 'Linking NovaID to your account...');
    await setDoc(
      doc(db, 'accounts', profile.id),
      {
        username: profile.name,
        usernameLower: profile.name.toLowerCase(),
        profileId: profile.id,
        novaidUsername: cleanedNovaUsername,
        novaidUsernameLower: novaidLower,
        novaidDisplayName: novaUser.displayName || cleanedNovaUsername,
        novaidGrantId: novaUser.grantId,
        novaidLinkedAt: now,
        updatedAt: now,
      },
      { merge: true }
    );

    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    onProgress?.(100, 'NovaID linked!');

    return {
      success: true,
      status: {
        linked: true,
        novaidUsername: cleanedNovaUsername,
        novaidDisplayName: novaUser.displayName || cleanedNovaUsername,
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Could not link NovaID to this account.',
    };
  }
}

export async function unlinkNovaIdFromCurrentAccount(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    if (isCurrentAccountLocal()) {
      return { success: false, error: 'Local accounts do not have linked NovaID credentials.' };
    }
    const profile = getMyProfile();
    if (!profile?.id) {
      return { success: false, error: 'No active account found.' };
    }
    const now = new Date().toISOString();
    await setDoc(
      doc(db, 'accounts', profile.id),
      {
        novaidUsername: '',
        novaidUsernameLower: '',
        novaidDisplayName: '',
        novaidGrantId: '',
        novaidLinkedAt: '',
        updatedAt: now,
      },
      { merge: true }
    );
    await logoutNovaIdSession();
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Could not unlink NovaID.',
    };
  }
}

export function suggestCubioNameFromNova(novaUser: NovaIdUserInfo): string {
  const candidates = [novaUser.displayName || '', novaUser.username || ''];
  for (const raw of candidates) {
    const cleaned = raw
      .replace(/cubio/gi, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_USERNAME_LENGTH)
      .trim();
    if (cleaned.length >= 2) {
      return cleaned;
    }
  }
  return '';
}

const PENDING_NOVAID_SETUP_FLAG_KEY = 'cag_pending_novaid_setup';
let pendingNovaIdSetupMemory: {
  user: NovaIdUserInfo;
  suggestedUsername: string;
} | null = null;

export function setPendingNovaIdSetup(novaUser: NovaIdUserInfo | null) {
  if (!novaUser) {
    pendingNovaIdSetupMemory = null;
    try {
      sessionStorage.removeItem(PENDING_NOVAID_SETUP_FLAG_KEY);
    } catch {}
    return;
  }
  pendingNovaIdSetupMemory = {
    user: novaUser,
    suggestedUsername: suggestCubioNameFromNova(novaUser),
  };
  try {
    sessionStorage.setItem(PENDING_NOVAID_SETUP_FLAG_KEY, '1');
  } catch {}
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('cag_novaid_setup_ready'));
    }
  } catch {}
}

export async function consumePendingNovaIdSetup(): Promise<{
  user: NovaIdUserInfo;
  suggestedUsername: string;
} | null> {
  if (pendingNovaIdSetupMemory) {
    const snap = pendingNovaIdSetupMemory;
    pendingNovaIdSetupMemory = null;
    try {
      sessionStorage.removeItem(PENDING_NOVAID_SETUP_FLAG_KEY);
    } catch {}
    return snap;
  }

  let hasFlag = false;
  try {
    hasFlag = sessionStorage.getItem(PENDING_NOVAID_SETUP_FLAG_KEY) === '1';
    if (hasFlag) sessionStorage.removeItem(PENDING_NOVAID_SETUP_FLAG_KEY);
  } catch {}

  if (!hasFlag) {
    return null;
  }

  const serverStatus = await fetchNovaIdSessionStatus().catch(() => ({
    authenticated: false,
    user: null,
  }));
  if (serverStatus.authenticated && serverStatus.user) {
    return {
      user: serverStatus.user,
      suggestedUsername: suggestCubioNameFromNova(serverStatus.user),
    };
  }
  return null;
}

async function resolveExistingLinkedNovaIdAccount(
  cleanedNovaUsername: string
): Promise<{
  profileId: string;
  linkedAccountData: AccountRecord | null;
  existingProfileSnapData: Record<string, unknown> | null;
} | null> {
  const novaidLower = cleanedNovaUsername.toLowerCase();
  const [lowerSnap, exactSnap] = await Promise.all([
    getDocs(
      query(collection(db, 'accounts'), where('novaidUsernameLower', '==', novaidLower), limit(1))
    ).catch(() => null),
    getDocs(
      query(collection(db, 'accounts'), where('novaidUsername', '==', cleanedNovaUsername), limit(1))
    ).catch(() => null),
  ]);

  const linkedAccountDoc =
    (lowerSnap && !lowerSnap.empty ? lowerSnap.docs[0] : null) ||
    (exactSnap && !exactSnap.empty ? exactSnap.docs[0] : null);

  if (linkedAccountDoc) {
    const linkedAccountData = linkedAccountDoc.data() as AccountRecord;
    const profileId =
      (linkedAccountData?.profileId && String(linkedAccountData.profileId).trim()) ||
      String(linkedAccountDoc.id).trim();
    if (profileId) {
      let existingProfileSnapData: Record<string, unknown> | null = null;
      try {
        const pSnap = await getDoc(doc(db, 'profiles', profileId));
        if (pSnap.exists()) {
          existingProfileSnapData = pSnap.data() as Record<string, unknown>;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `profiles/${profileId}`);
      }
      return { profileId, linkedAccountData, existingProfileSnapData };
    }
  }

  // Backward-compatible lookup for legacy auto-created novaid_<name> accounts
  const legacyProfileId = `novaid_${normalizeAccountId(cleanedNovaUsername)}`;
  const [legacyAccSnap, legacyProfSnap] = await Promise.all([
    getDoc(doc(db, 'accounts', legacyProfileId)).catch(() => null),
    getDoc(doc(db, 'profiles', legacyProfileId)).catch(() => null),
  ]);

  if (legacyAccSnap?.exists()) {
    const accData = legacyAccSnap.data() as AccountRecord;
    const storedNovaLower = String(accData.novaidUsernameLower || '').trim().toLowerCase();
    // Skip stubs explicitly unlinked when a player migrated NovaID to another account
    if (accData.novaidUsernameLower !== '' && (!storedNovaLower || storedNovaLower === novaidLower)) {
      return {
        profileId: String(accData.profileId || legacyProfileId),
        linkedAccountData: accData,
        existingProfileSnapData: legacyProfSnap?.exists()
          ? (legacyProfSnap.data() as Record<string, unknown>)
          : null,
      };
    }
    return null;
  }

  if (legacyProfSnap?.exists()) {
    return {
      profileId: legacyProfileId,
      linkedAccountData: null,
      existingProfileSnapData: legacyProfSnap.data() as Record<string, unknown>,
    };
  }

  return null;
}

async function finalizeNovaIdSignInSession(
  profileId: string,
  loadedProfile: PlayerProfile,
  onProgress?: AuthProgressCallback,
  progressLabel = 'Signed in with NovaID!'
): Promise<{ success: true; profile: PlayerProfile }> {
  clearAvatarLocalDirty(profileId);
  clearWalletLocalDirty(profileId);
  localStorage.setItem('cag_party_player_id', profileId);
  localStorage.setItem('cag_my_creator_id', profileId);
  localStorage.setItem('cag_player_profile', JSON.stringify(loadedProfile));
  localStorage.setItem('cag_player_avatar', JSON.stringify(loadedProfile.avatar));

  saveStoredAuthSession({
    username: loadedProfile.name,
    profileId,
    hasPassword: true,
    authenticated: true,
    authProvider: 'novaid',
  });

  setPendingNovaIdSetup(null);

  onProgress?.(82, 'Syncing maps, pets & coins...');
  await Promise.all([
    import('./mapStorage')
      .then(({ syncUserOwnedMapsFromCloud }) =>
        syncUserOwnedMapsFromCloud(profileId, loadedProfile.name)
      )
      .catch(() => []),
    import('./petService')
      .then(({ syncPetWalletFromCloud }) => syncPetWalletFromCloud())
      .catch(() => null),
  ]);

  window.dispatchEvent(new CustomEvent('cag_profile_update'));
  window.dispatchEvent(new CustomEvent('cag_auth_changed'));
  onProgress?.(100, progressLabel);

  return { success: true, profile: loadedProfile };
}

export async function signInWithNovaIdUser(
  novaUser: NovaIdUserInfo,
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  needsAccountSetup?: boolean;
  suggestedUsername?: string;
  novaUser?: NovaIdUserInfo;
  profile?: PlayerProfile;
  error?: string;
}> {
  try {
    const cleanedNovaUsername = novaUser.username.trim();
    if (!cleanedNovaUsername) {
      return { success: false, error: 'NovaID did not return a username.' };
    }

    const novaidLower = cleanedNovaUsername.toLowerCase();
    onProgress?.(45, 'Looking up NovaID account...');

    const existing = await resolveExistingLinkedNovaIdAccount(cleanedNovaUsername);
    if (!existing) {
      onProgress?.(60, 'Choose your Cubio name...');
      return {
        success: false,
        needsAccountSetup: true,
        suggestedUsername: suggestCubioNameFromNova(novaUser),
        novaUser,
      };
    }

    const { profileId, linkedAccountData, existingProfileSnapData } = existing;
    const now = new Date().toISOString();
    const fallbackName =
      (linkedAccountData?.username && String(linkedAccountData.username).trim()) ||
      suggestCubioNameFromNova(novaUser) ||
      cleanedNovaUsername.slice(0, MAX_USERNAME_LENGTH) ||
      'Player';

    onProgress?.(65, 'Loading profile...');
    let loadedProfile: PlayerProfile;

    if (existingProfileSnapData) {
      const pData = existingProfileSnapData;
      const resolvedName = String(pData.name || fallbackName).trim() || fallbackName;
      let avatar: AvatarConfig = {
        name: resolvedName,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      };
      try {
        if (typeof pData.avatarJson === 'string' && pData.avatarJson) {
          avatar = JSON.parse(pData.avatarJson);
        }
      } catch {}

      const avatarTs = String(pData.avatarUpdatedAt || pData.updatedAt || now);
      loadedProfile = {
        id: profileId,
        name: resolvedName,
        avatar: attachLocalSkinToAvatar(stripLocalSkinFromAvatar(avatar)),
        isPublic: pData.isPublic !== undefined ? Boolean(pData.isPublic) : true,
        mapsCleared: Number(pData.mapsCleared || 0),
        mapsCreated: Number(pData.mapsCreated || 0),
        partiesPlayed: Number(pData.partiesPlayed || 0),
        partiesWon: Number(pData.partiesWon || 0),
        addonsCreated: Number(pData.addonsCreated || 0),
        avatarUpdatedAt: avatarTs,
        updatedAt: String(pData.updatedAt || avatarTs),
      };
      setLastSyncedAvatarMeta(profileId, Date.parse(avatarTs) || 0, pData.avatarWriterId ? String(pData.avatarWriterId) : undefined);
    } else {
      const defaultAvatar: AvatarConfig = attachLocalSkinToAvatar({
        name: fallbackName,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      });
      loadedProfile = {
        id: profileId,
        name: fallbackName,
        avatar: defaultAvatar,
        isPublic: true,
        mapsCleared: 0,
        mapsCreated: 0,
        partiesPlayed: 0,
        partiesWon: 0,
        addonsCreated: 0,
        avatarUpdatedAt: now,
        updatedAt: now,
      };
    }

    try {
      await setDoc(
        doc(db, 'accounts', profileId),
        {
          username: loadedProfile.name,
          usernameLower: loadedProfile.name.toLowerCase(),
          profileId,
          ...(linkedAccountData?.provider ? {} : { provider: 'novaid' }),
          novaidUsername: cleanedNovaUsername,
          novaidUsernameLower: novaidLower,
          novaidDisplayName: novaUser.displayName || cleanedNovaUsername,
          novaidGrantId: novaUser.grantId,
          avatarJson: JSON.stringify(stripLocalSkinFromAvatar(loadedProfile.avatar)),
          updatedAt: now,
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `accounts/${profileId}`);
    }

    return finalizeNovaIdSignInSession(profileId, loadedProfile, onProgress);
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'NovaID sign-in failed. Please try again.',
    };
  }
}

export async function createCubioAccountWithNovaId(
  novaUser: NovaIdUserInfo,
  usernameInput: string,
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const cleanedNovaUsername = novaUser.username.trim();
  if (!cleanedNovaUsername) {
    return { success: false, error: 'NovaID did not return a username.' };
  }

  const trimmedUser = usernameInput.trim();
  const usernameErr = validateNewUsername(trimmedUser);
  if (usernameErr) {
    return { success: false, error: usernameErr };
  }

  try {
    onProgress?.(20, 'Checking NovaID link...');
    const alreadyLinked = await resolveExistingLinkedNovaIdAccount(cleanedNovaUsername);
    if (alreadyLinked) {
      const existingResult = await signInWithNovaIdUser(novaUser, onProgress);
      if (existingResult.success && existingResult.profile) {
        return { success: true, profile: existingResult.profile };
      }
      return { success: false, error: existingResult.error || 'Could not load linked Cubio account.' };
    }

    onProgress?.(40, 'Checking Cubio name availability...');
    const existingAccount = await resolveAccountRecord(trimmedUser);
    if (existingAccount) {
      return {
        success: false,
        error: 'That Cubio name is already taken. Please pick another name.',
      };
    }

    onProgress?.(65, 'Creating your Cubio account...');
    const newProfileId = `ply_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const now = new Date().toISOString();
    const novaidLower = cleanedNovaUsername.toLowerCase();

    const cleanAvatar: AvatarConfig = stripLocalSkinFromAvatar({
      name: trimmedUser,
      color: '#ffffff',
      eyeStyle: 'normal',
      hat: 'none',
      trail: 'none',
    });
    const cloudSafeAvatarJson = JSON.stringify(cleanAvatar);

    const newProfile: PlayerProfile = {
      id: newProfileId,
      name: trimmedUser,
      avatar: attachLocalSkinToAvatar(cleanAvatar),
      isPublic: true,
      mapsCleared: 0,
      mapsCreated: 0,
      partiesPlayed: 0,
      partiesWon: 0,
      addonsCreated: 0,
      updatedAt: now,
    };

    const accountData: AccountRecord & { avatarJson: string } = {
      username: trimmedUser,
      usernameLower: trimmedUser.toLowerCase(),
      passwordHash: '',
      profileId: newProfileId,
      provider: 'novaid',
      novaidUsername: cleanedNovaUsername,
      novaidUsernameLower: novaidLower,
      novaidDisplayName: novaUser.displayName || cleanedNovaUsername,
      novaidGrantId: novaUser.grantId,
      novaidLinkedAt: now,
      avatarJson: cloudSafeAvatarJson,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await Promise.all([
        setDoc(doc(db, 'profiles', newProfileId), {
          id: newProfileId,
          name: trimmedUser,
          nameLower: trimmedUser.toLowerCase(),
          avatarJson: cloudSafeAvatarJson,
          isPublic: true,
          mapsCleared: 0,
          mapsCreated: 0,
          partiesPlayed: 0,
          partiesWon: 0,
          addonsCreated: 0,
          createdAt: now,
          updatedAt: now,
        }),
        setDoc(doc(db, 'accounts', newProfileId), accountData),
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `profiles/${newProfileId}`);
    }

    return finalizeNovaIdSignInSession(
      newProfileId,
      newProfile,
      onProgress,
      'Cubio account created!'
    );
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create Cubio account with NovaID.',
    };
  }
}

export async function exchangeNovaIdCodeRaw(
  code: string,
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  user?: NovaIdUserInfo;
  error?: string;
}> {
  try {
    onProgress?.(35, 'Verifying NovaID grant...');
    const resp = await fetch('/api/auth/novaid/exchange', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ code }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.user) {
      return {
        success: false,
        error: data?.error || 'NovaID session verification failed. Please try again.',
      };
    }
    return { success: true, user: data.user as NovaIdUserInfo };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Could not complete NovaID sign-in.',
    };
  }
}

export async function exchangeNovaIdCode(
  code: string,
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const exchanged = await exchangeNovaIdCodeRaw(code, onProgress);
  if (!exchanged.success || !exchanged.user) {
    return { success: false, error: exchanged.error };
  }
  return signInWithNovaIdUser(exchanged.user, onProgress);
}

let inFlightNovaIdCompletion: Promise<{
  handled: boolean;
  success?: boolean;
  linked?: boolean;
  needsAccountSetup?: boolean;
  suggestedUsername?: string;
  novaUser?: NovaIdUserInfo;
  profile?: PlayerProfile;
  error?: string;
}> | null = null;

export function completePendingNovaIdCallback(): Promise<{
  handled: boolean;
  success?: boolean;
  linked?: boolean;
  needsAccountSetup?: boolean;
  suggestedUsername?: string;
  novaUser?: NovaIdUserInfo;
  profile?: PlayerProfile;
  error?: string;
}> {
  if (typeof window === 'undefined') {
    return Promise.resolve({ handled: false });
  }

  const url = new URL(window.location.href);
  const exchangeCode = (url.searchParams.get('novaid_exchange') || '').trim();
  const returnedState = (url.searchParams.get('novaid_state') || '').trim();
  const errorParam = (url.searchParams.get('novaid_error') || '').trim();

  if (!exchangeCode && !errorParam) {
    return Promise.resolve({ handled: false });
  }

  if (inFlightNovaIdCompletion) {
    return inFlightNovaIdCompletion;
  }

  url.searchParams.delete('novaid_exchange');
  url.searchParams.delete('novaid_state');
  url.searchParams.delete('novaid_error');
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);

  let pendingLinkTarget = '';
  try {
    pendingLinkTarget =
      sessionStorage.getItem(PENDING_NOVAID_LINK_PROFILE_KEY) ||
      localStorage.getItem(PENDING_NOVAID_LINK_PROFILE_KEY) ||
      '';
    sessionStorage.removeItem(PENDING_NOVAID_LINK_PROFILE_KEY);
    localStorage.removeItem(PENDING_NOVAID_LINK_PROFILE_KEY);
  } catch {}

  inFlightNovaIdCompletion = (async () => {
    if (errorParam) {
      try {
        sessionStorage.setItem(PENDING_NOVAID_ERROR_KEY, errorParam);
      } catch {}
      return { handled: true, success: false, error: errorParam };
    }

    if (returnedState && !verifyAndConsumeClientNovaIdState(returnedState)) {
      const stateErr = 'NovaID sign-in state mismatch. Please try again.';
      try {
        sessionStorage.setItem(PENDING_NOVAID_ERROR_KEY, stateErr);
      } catch {}
      return { handled: true, success: false, error: stateErr };
    }

    let verifiedUser: NovaIdUserInfo | null = null;
    const rawExchanged = await exchangeNovaIdCodeRaw(exchangeCode);
    if (rawExchanged.success && rawExchanged.user) {
      verifiedUser = rawExchanged.user;
    } else {
      const status = await fetchNovaIdSessionStatus();
      if (status.authenticated && status.user) {
        verifiedUser = status.user;
      }
    }

    if (!verifiedUser) {
      const errMsg = rawExchanged.error || 'NovaID sign-in could not be completed.';
      try {
        sessionStorage.setItem(PENDING_NOVAID_ERROR_KEY, errMsg);
      } catch {}
      return { handled: true, success: false, error: errMsg };
    }

    const currentSession = getStoredAuthSession();
    if (
      pendingLinkTarget &&
      currentSession?.authenticated &&
      getMyProfile().id === pendingLinkTarget
    ) {
      const linked = await linkNovaIdToCurrentAccount(verifiedUser);
      if (linked.success) {
        try {
          sessionStorage.setItem(
            PENDING_NOVAID_NOTICE_KEY,
            `Linked NovaID @${verifiedUser.username} to your account.`
          );
        } catch {}
        return { handled: true, success: true, linked: true };
      }
      const errMsg = linked.error || 'Could not link NovaID to your account.';
      try {
        sessionStorage.setItem(PENDING_NOVAID_ERROR_KEY, errMsg);
      } catch {}
      return { handled: true, success: false, linked: true, error: errMsg };
    }

    const signedIn = await signInWithNovaIdUser(verifiedUser);
    if (signedIn.success) {
      return { handled: true, success: true, profile: signedIn.profile };
    }

    if (signedIn.needsAccountSetup) {
      setPendingNovaIdSetup(verifiedUser);
      return {
        handled: true,
        success: false,
        needsAccountSetup: true,
        novaUser: verifiedUser,
        suggestedUsername: signedIn.suggestedUsername,
      };
    }

    const errMsg = signedIn.error || 'NovaID sign-in could not be completed.';
    try {
      sessionStorage.setItem(PENDING_NOVAID_ERROR_KEY, errMsg);
    } catch {}
    return { handled: true, success: false, error: errMsg };
  })();

  return inFlightNovaIdCompletion;
}

const RAW_ACCOUNT_ID_REGEX = /^(g|gc|ms|novaid|ply)_[A-Za-z0-9_-]{6,}$/;

export function isRawAccountIdString(value: string): boolean {
  return RAW_ACCOUNT_ID_REGEX.test(value.trim());
}

/**
 * Removes redundant legacy underscore alias docs in `accounts` (e.g. `gregory_el_goof`,
 * `josh_rarey`) after merging any credentials/fields into their canonical `accounts/${profileId}`
 * doc, and deletes empty orphan `accounts` / `profiles` docs that only have raw IDs with no content.
 */
export async function cleanupDuplicateAndOrphanAccounts(): Promise<{
  mergedCount: number;
  deletedCount: number;
}> {
  let mergedCount = 0;
  let deletedCount = 0;

  try {
    const [accountsSnap, profilesSnap, mapsSnap, worldsSnap, addonsSnap, pluginsSnap, soundsSnap, walletsSnap] =
      await Promise.all([
        getDocs(collection(db, 'accounts')),
        getDocs(collection(db, 'profiles')),
        getDocs(collection(db, 'maps')),
        getDocs(collection(db, 'worlds')),
        getDocs(collection(db, 'addons')),
        getDocs(collection(db, 'plugins')),
        getDocs(collection(db, 'sound_tracks')),
        getDocs(collection(db, 'pet_wallets')),
      ]);

    const activeOwnerIds = new Set<string>();
    const profileMap = new Map<string, Record<string, any>>();
    profilesSnap.forEach((d) => {
      const data = d.data() || {};
      profileMap.set(d.id, data);
      if (data.name && !isRawAccountIdString(String(data.name))) {
        activeOwnerIds.add(d.id);
      }
      if (Number(data.mapsCleared || 0) > 0 || Number(data.mapsCreated || 0) > 0 || Number(data.partiesWon || 0) > 0) {
        activeOwnerIds.add(d.id);
      }
    });

    mapsSnap.forEach((d) => {
      const data = d.data();
      if (data?.authorId) activeOwnerIds.add(String(data.authorId));
      if (data?.worldRecordHolderId) activeOwnerIds.add(String(data.worldRecordHolderId));
      if (data?.petWorldRecordHolderId) activeOwnerIds.add(String(data.petWorldRecordHolderId));
    });
    worldsSnap.forEach((d) => {
      if (d.data()?.authorId) activeOwnerIds.add(String(d.data().authorId));
    });
    addonsSnap.forEach((d) => {
      if (d.data()?.authorId) activeOwnerIds.add(String(d.data().authorId));
    });
    pluginsSnap.forEach((d) => {
      if (d.data()?.authorId) activeOwnerIds.add(String(d.data().authorId));
    });
    soundsSnap.forEach((d) => {
      if (d.data()?.authorId) activeOwnerIds.add(String(d.data().authorId));
    });
    walletsSnap.forEach((d) => {
      const data = d.data() || {};
      let w: any = data;
      try {
        if (data.walletJson) w = JSON.parse(data.walletJson);
      } catch {}
      if ((Array.isArray(w.ownedPets) && w.ownedPets.length > 0) || Number(w.coins || 0) > 0) {
        activeOwnerIds.add(d.id);
      }
    });

    const accountsById = new Map<string, Record<string, any>>();
    accountsSnap.forEach((d) => {
      accountsById.set(d.id, d.data() || {});
    });

    const toDeleteIds = new Set<string>();

    for (const [docId, data] of accountsById.entries()) {
      const pid = String(data.profileId || '').trim();
      const uname = String(data.username || data.name || '').trim();

      // Case 1: Redundant underscore/alias doc pointing to a canonical profileId doc
      if (pid && docId !== pid) {
        const canonical = accountsById.get(pid) || {};
        const mergedUsername = String(canonical.username || uname || '').trim();
        const mergedCreatedAt = [canonical.createdAt, data.createdAt]
          .filter((v): v is string => typeof v === 'string' && v.length > 0)
          .sort()[0] || new Date().toISOString();

        const mergedDoc: Record<string, any> = {
          ...data,
          ...canonical,
          profileId: pid,
          username: mergedUsername || pid,
          usernameLower: (mergedUsername || pid).toLowerCase(),
          passwordHash: canonical.passwordHash || data.passwordHash || '',
          email: canonical.email || data.email || '',
          emailVerified: Boolean(canonical.emailVerified || data.emailVerified),
          ownedMapIds: Array.from(
            new Set([
              ...(Array.isArray(data.ownedMapIds) ? data.ownedMapIds : []),
              ...(Array.isArray(canonical.ownedMapIds) ? canonical.ownedMapIds : []),
            ])
          ),
          createdAt: mergedCreatedAt,
          updatedAt: canonical.updatedAt || data.updatedAt || new Date().toISOString(),
        };

        await setDoc(doc(db, 'accounts', pid), mergedDoc, { merge: true }).catch(() => {});
        accountsById.set(pid, mergedDoc);
        mergedCount += 1;
        toDeleteIds.add(docId);
        continue;
      }

      // Case 2: Empty orphan / raw-ID stub account with no real username, no password/email, and no owned items
      const hasRealName = Boolean(uname) && !isRawAccountIdString(uname);
      const hasProfile = Boolean(profileMap.get(docId)?.name) && !isRawAccountIdString(String(profileMap.get(docId)?.name));
      const hasCredentials = Boolean(data.passwordHash || data.email);
      const ownsAnything = activeOwnerIds.has(docId) || (pid ? activeOwnerIds.has(pid) : false);

      if (!hasRealName && !hasProfile && !hasCredentials && !ownsAnything) {
        toDeleteIds.add(docId);
      }
    }

    // Delete redundant & empty stub docs in chunks
    const idsList = Array.from(toDeleteIds);
    for (let i = 0; i < idsList.length; i += 20) {
      const batch = idsList.slice(i, i + 20);
      await Promise.all(
        batch.map(async (id) => {
          try {
            await deleteDoc(doc(db, 'accounts', id));
            deletedCount += 1;
          } catch {}
        })
      );
    }
  } catch (err) {
    console.warn('Account cleanup notice:', err);
  }

  return { mergedCount, deletedCount };
}

const ADRIAN_MERGE_DONE_KEY = 'cag_adrian_dev_merged_into_adrian__v1';
let adrianMergePromise: Promise<{ merged: boolean; targetProfileId: string; mergedCount: number }> | null = null;

/**
 * Merges legacy accounts "Adrian" and "Dev_" into the unified "Adrian_" account:
 * combines password hashes, email, stats, owned maps/worlds/addons/plugins/survival mods,
 * pet wallets (coins, pets, unlocked cosmetics), and deletes duplicate source records.
 * Safe and idempotent across repeated invocations.
 */
export async function mergeLegacyAccountsIntoAdrian_(force = false): Promise<{
  merged: boolean;
  targetProfileId: string;
  mergedCount: number;
}> {
  if (!force && adrianMergePromise) {
    return adrianMergePromise;
  }

  adrianMergePromise = (async () => {
    const targetUsername = 'Adrian_';
    const targetLower = 'adrian_';
    const legacyLowers = new Set(['adrian', 'dev_']);
    const allLowers = new Set(['adrian', 'dev_', 'adrian_']);

    try {
      const [
        accountsSnap,
        profilesSnap,
        mapsSnap,
        worldsSnap,
        addonsSnap,
        pluginsSnap,
        modsSnap,
        walletsSnap,
      ] = await Promise.all([
        getDocs(collection(db, 'accounts')).catch(() => null),
        getDocs(collection(db, 'profiles')).catch(() => null),
        getDocs(collection(db, 'maps')).catch(() => null),
        getDocs(collection(db, 'worlds')).catch(() => null),
        getDocs(collection(db, 'addons')).catch(() => null),
        getDocs(collection(db, 'plugins')).catch(() => null),
        getDocs(collection(db, 'survival_mods')).catch(() => null),
        getDocs(collection(db, 'pet_wallets')).catch(() => null),
      ]);

      const matchingAccounts: Array<{ docId: string; data: Record<string, any> }> = [];
      const matchingProfiles: Array<{ docId: string; data: Record<string, any> }> = [];

      accountsSnap?.forEach((d) => {
        const dt = d.data() || {};
        const unameLower = String(dt.usernameLower || dt.username || dt.name || '').trim().toLowerCase();
        const docLower = d.id.trim().toLowerCase();
        if (allLowers.has(unameLower) || allLowers.has(docLower)) {
          matchingAccounts.push({ docId: d.id, data: dt });
        }
      });

      profilesSnap?.forEach((d) => {
        const dt = d.data() || {};
        const nameLower = String(dt.nameLower || dt.name || '').trim().toLowerCase();
        const docLower = d.id.trim().toLowerCase();
        if (allLowers.has(nameLower) || allLowers.has(docLower)) {
          matchingProfiles.push({ docId: d.id, data: dt });
        }
      });

      const localProf = getMyProfile();
      const localSession = getStoredAuthSession();
      const localNameLower = String(localProf.name || '').trim().toLowerCase();
      const localSessLower = String(localSession?.username || '').trim().toLowerCase();
      const localIsAdrianAlias = allLowers.has(localNameLower) || allLowers.has(localSessLower);

      if (matchingAccounts.length === 0 && matchingProfiles.length === 0 && !localIsAdrianAlias) {
        return { merged: false, targetProfileId: '', mergedCount: 0 };
      }

      // Pick canonical target profileId: prefer Adrian_ > Dev_ > Adrian > local
      const pickOrder = ['adrian_', 'dev_', 'adrian'];
      let targetProfileId = '';
      for (const wanted of pickOrder) {
        const acc = matchingAccounts.find(
          (a) =>
            String(a.data.usernameLower || a.data.username || '').trim().toLowerCase() === wanted &&
            String(a.data.profileId || '').trim()
        );
        if (acc) {
          targetProfileId = String(acc.data.profileId || acc.docId).trim();
          break;
        }
        const prof = matchingProfiles.find(
          (p) => String(p.data.nameLower || p.data.name || '').trim().toLowerCase() === wanted
        );
        if (prof) {
          targetProfileId = prof.docId;
          break;
        }
      }
      if (!targetProfileId && localIsAdrianAlias) {
        targetProfileId = localProf.id || `ply_${Date.now()}_adrian_`;
      }
      if (!targetProfileId) {
        targetProfileId = 'adrian_';
      }

      const sourceIds = new Set<string>([targetProfileId]);
      for (const a of matchingAccounts) {
        sourceIds.add(a.docId);
        if (a.data.profileId) sourceIds.add(String(a.data.profileId));
      }
      for (const p of matchingProfiles) {
        sourceIds.add(p.docId);
      }
      if (localIsAdrianAlias && localProf.id) {
        sourceIds.add(localProf.id);
      }

      const legacyDocIdsToDeleteAcc = new Set<string>();
      const legacyDocIdsToDeleteProf = new Set<string>();
      for (const a of matchingAccounts) {
        if (a.docId !== targetProfileId) legacyDocIdsToDeleteAcc.add(a.docId);
      }
      for (const p of matchingProfiles) {
        if (p.docId !== targetProfileId) legacyDocIdsToDeleteProf.add(p.docId);
      }

      const now = new Date().toISOString();

      // Sort accounts so target (Adrian_) wins ties over Dev_ over Adrian
      const sortedAccounts = [...matchingAccounts].sort((a, b) => {
        const al = String(a.data.usernameLower || a.data.username || '').toLowerCase();
        const bl = String(b.data.usernameLower || b.data.username || '').toLowerCase();
        return pickOrder.indexOf(al) - pickOrder.indexOf(bl);
      });

      const primaryHash =
        sortedAccounts.find((a) => a.data.passwordHash)?.data.passwordHash ||
        (localIsAdrianAlias ? localStorage.getItem('cag_local_password_hash') || '' : '');
      const allHashes = Array.from(
        new Set(
          sortedAccounts
            .flatMap((a) => [
              a.data.passwordHash,
              ...(Array.isArray(a.data.alternatePasswordHashes) ? a.data.alternatePasswordHashes : []),
            ])
            .filter((h): h is string => typeof h === 'string' && h.length > 0)
        )
      );

      const bestEmailAcc =
        sortedAccounts.find((a) => a.data.emailVerified && a.data.email) ||
        sortedAccounts.find((a) => a.data.email);
      const mergedOwnedMapIds = Array.from(
        new Set(
          sortedAccounts.flatMap((a) =>
            Array.isArray(a.data.ownedMapIds) ? a.data.ownedMapIds.map(String) : []
          )
        )
      );
      const earliestCreatedAt =
        sortedAccounts
          .map((a) => String(a.data.createdAt || ''))
          .filter(Boolean)
          .sort()[0] || now;

      const canonicalAccountPayload: Record<string, any> = {
        username: targetUsername,
        usernameLower: targetLower,
        profileId: targetProfileId,
        passwordHash: primaryHash,
        alternatePasswordHashes: allHashes,
        email: bestEmailAcc?.data.email || '',
        emailVerified: Boolean(bestEmailAcc?.data.emailVerified),
        provider: sortedAccounts.find((a) => a.data.provider)?.data.provider || 'password',
        ownedMapIds: mergedOwnedMapIds,
        createdAt: earliestCreatedAt,
        updatedAt: now,
      };
      await setDoc(doc(db, 'accounts', targetProfileId), canonicalAccountPayload, { merge: true }).catch(
        () => {}
      );

      // Merge profiles idempotently using mergedSourceIds
      const existingTargetProf =
        matchingProfiles.find((p) => p.docId === targetProfileId)?.data || {};
      const alreadyMergedProfIds = new Set<string>(
        Array.isArray(existingTargetProf.mergedSourceIds)
          ? existingTargetProf.mergedSourceIds.map(String)
          : []
      );
      alreadyMergedProfIds.add(targetProfileId);

      let mapsCleared = Number(existingTargetProf.mapsCleared || 0);
      let mapsCreated = Number(existingTargetProf.mapsCreated || 0);
      let partiesPlayed = Number(existingTargetProf.partiesPlayed || 0);
      let partiesWon = Number(existingTargetProf.partiesWon || 0);
      let addonsCreated = Number(existingTargetProf.addonsCreated || 0);

      for (const p of matchingProfiles) {
        if (p.docId === targetProfileId || alreadyMergedProfIds.has(p.docId)) continue;
        mapsCleared += Number(p.data.mapsCleared || 0);
        mapsCreated += Number(p.data.mapsCreated || 0);
        partiesPlayed += Number(p.data.partiesPlayed || 0);
        partiesWon += Number(p.data.partiesWon || 0);
        addonsCreated += Number(p.data.addonsCreated || 0);
        alreadyMergedProfIds.add(p.docId);
      }

      const sortedProfiles = [...matchingProfiles].sort((a, b) => {
        const al = String(a.data.nameLower || a.data.name || '').toLowerCase();
        const bl = String(b.data.nameLower || b.data.name || '').toLowerCase();
        return pickOrder.indexOf(al) - pickOrder.indexOf(bl);
      });

      let chosenAvatar: AvatarConfig = {
        name: targetUsername,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      };
      for (const p of sortedProfiles) {
        try {
          if (p.data.avatarJson) {
            chosenAvatar = { ...JSON.parse(String(p.data.avatarJson)), name: targetUsername };
            break;
          }
        } catch {}
      }
      if (localIsAdrianAlias && localProf.avatar) {
        chosenAvatar = { ...stripLocalSkinFromAvatar(localProf.avatar), name: targetUsername };
      }
      const cleanAvatar = stripLocalSkinFromAvatar({ ...chosenAvatar, name: targetUsername });

      const canonicalProfilePayload = {
        id: targetProfileId,
        name: targetUsername,
        nameLower: targetLower,
        avatarJson: JSON.stringify(cleanAvatar),
        isPublic: true,
        mapsCleared,
        mapsCreated,
        partiesPlayed,
        partiesWon,
        addonsCreated,
        mergedSourceIds: Array.from(alreadyMergedProfIds),
        updatedAt: now,
      };
      await setDoc(doc(db, 'profiles', targetProfileId), canonicalProfilePayload, { merge: true }).catch(
        () => {}
      );

      // Reassign authored maps, worlds, addons, plugins, survival_mods
      const isSourceAuthor = (authorId?: unknown, authorName?: unknown): boolean => {
        const aid = String(authorId || '').trim();
        const aname = String(authorName || '').trim().toLowerCase();
        return (Boolean(aid) && sourceIds.has(aid)) || allLowers.has(aname);
      };

      const migrationWrites: Promise<any>[] = [];

      mapsSnap?.forEach((d) => {
        const dt = d.data() || {};
        const patch: Record<string, any> = {};
        if (isSourceAuthor(dt.authorId, dt.authorName)) {
          if (dt.authorId !== targetProfileId || dt.authorName !== targetUsername) {
            patch.authorId = targetProfileId;
            patch.authorName = targetUsername;
          }
        }
        if (isSourceAuthor(dt.worldRecordHolderId, dt.worldRecordHolderName)) {
          patch.worldRecordHolderId = targetProfileId;
          patch.worldRecordHolderName = targetUsername;
        }
        if (isSourceAuthor(dt.petWorldRecordHolderId, dt.petWorldRecordHolderName)) {
          patch.petWorldRecordHolderId = targetProfileId;
          patch.petWorldRecordHolderName = targetUsername;
        }
        if (Object.keys(patch).length > 0) {
          migrationWrites.push(setDoc(doc(db, 'maps', d.id), patch, { merge: true }).catch(() => {}));
        }
      });

      worldsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (
          isSourceAuthor(dt.authorId, dt.authorName) &&
          (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
        ) {
          migrationWrites.push(
            setDoc(
              doc(db, 'worlds', d.id),
              { authorId: targetProfileId, authorName: targetUsername },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      addonsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (
          isSourceAuthor(dt.authorId, dt.authorName) &&
          (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
        ) {
          migrationWrites.push(
            setDoc(
              doc(db, 'addons', d.id),
              { authorId: targetProfileId, authorName: targetUsername },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      pluginsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (
          isSourceAuthor(dt.authorId, dt.authorName) &&
          (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
        ) {
          migrationWrites.push(
            setDoc(
              doc(db, 'plugins', d.id),
              { authorId: targetProfileId, authorName: targetUsername },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      modsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (
          isSourceAuthor(dt.authorId, dt.authorName) &&
          (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
        ) {
          migrationWrites.push(
            setDoc(
              doc(db, 'survival_mods', d.id),
              { authorId: targetProfileId, authorName: targetUsername },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      // Merge pet wallets idempotently
      const sourceWallets: Array<{ docId: string; wallet: Record<string, any> }> = [];
      walletsSnap?.forEach((d) => {
        const dt = d.data() || {};
        const docLower = d.id.trim().toLowerCase();
        if (sourceIds.has(d.id) || legacyLowers.has(docLower) || docLower === targetLower) {
          let parsed: Record<string, any> = dt;
          try {
            if (dt.walletJson) parsed = JSON.parse(String(dt.walletJson));
          } catch {}
          sourceWallets.push({ docId: d.id, wallet: parsed });
        }
      });

      if (sourceWallets.length > 0) {
        const targetWalletEntry = sourceWallets.find((w) => w.docId === targetProfileId);
        const baseWallet: Record<string, any> = targetWalletEntry?.wallet
          ? { ...targetWalletEntry.wallet }
          : {
              coins: 0,
              ownedPets: [],
              equippedPetIds: [],
              unlockedCosmetics: [],
            };
        const mergedWalletSources = new Set<string>(
          Array.isArray(baseWallet.mergedWalletIds) ? baseWallet.mergedWalletIds.map(String) : []
        );
        mergedWalletSources.add(targetProfileId);

        let coins = Number(baseWallet.coins || 0);
        const petList: any[] = Array.isArray(baseWallet.ownedPets) ? [...baseWallet.ownedPets] : [];
        const seenPetKeys = new Set(
          petList.map((p) => String(p.instanceId || `${p.id}_${p.acquiredAt || ''}`))
        );
        const cosmetics = new Set<string>(
          Array.isArray(baseWallet.unlockedCosmetics) ? baseWallet.unlockedCosmetics.map(String) : []
        );
        const equipped = new Set<string>(
          Array.isArray(baseWallet.equippedPetIds) ? baseWallet.equippedPetIds.map(String) : []
        );

        for (const sw of sourceWallets) {
          if (sw.docId === targetProfileId || mergedWalletSources.has(sw.docId)) continue;
          coins += Number(sw.wallet.coins || 0);
          if (Array.isArray(sw.wallet.ownedPets)) {
            for (const pet of sw.wallet.ownedPets) {
              const key = String(pet.instanceId || `${pet.id}_${pet.acquiredAt || ''}`);
              if (!seenPetKeys.has(key)) {
                seenPetKeys.add(key);
                petList.push(pet);
              }
            }
          }
          if (Array.isArray(sw.wallet.unlockedCosmetics)) {
            for (const c of sw.wallet.unlockedCosmetics) cosmetics.add(String(c));
          }
          if (Array.isArray(sw.wallet.equippedPetIds)) {
            for (const eq of sw.wallet.equippedPetIds) {
              if (equipped.size < 3) equipped.add(String(eq));
            }
          }
          mergedWalletSources.add(sw.docId);
          migrationWrites.push(deleteDoc(doc(db, 'pet_wallets', sw.docId)).catch(() => {}));
        }

        const mergedWallet = {
          ...baseWallet,
          coins,
          ownedPets: petList,
          equippedPetIds: Array.from(equipped),
          unlockedCosmetics: Array.from(cosmetics),
          mergedWalletIds: Array.from(mergedWalletSources),
          updatedAt: now,
        };
        migrationWrites.push(
          setDoc(
            doc(db, 'pet_wallets', targetProfileId),
            {
              profileId: targetProfileId,
              walletJson: JSON.stringify(mergedWallet),
              coins: mergedWallet.coins,
              updatedAt: now,
            },
            { merge: true }
          ).catch(() => {})
        );
      }

      // Delete duplicate source accounts & profiles (data safely preserved in canonical targetProfileId)
      for (const oldAccId of legacyDocIdsToDeleteAcc) {
        migrationWrites.push(deleteDoc(doc(db, 'accounts', oldAccId)).catch(() => {}));
      }
      for (const oldProfId of legacyDocIdsToDeleteProf) {
        migrationWrites.push(deleteDoc(doc(db, 'profiles', oldProfId)).catch(() => {}));
      }

      await Promise.all(migrationWrites);

      if (localIsAdrianAlias) {
        const finalAvatar = attachLocalSkinToAvatar({ ...chosenAvatar, name: targetUsername });
        const finalProfile: PlayerProfile = {
          id: targetProfileId,
          name: targetUsername,
          avatar: finalAvatar,
          isPublic: true,
          mapsCleared,
          mapsCreated,
          partiesPlayed,
          partiesWon,
          addonsCreated,
          updatedAt: now,
        };
        localStorage.setItem('cag_party_player_id', targetProfileId);
        localStorage.setItem('cag_my_creator_id', targetProfileId);
        localStorage.setItem('cag_player_profile', JSON.stringify(finalProfile));
        localStorage.setItem('cag_player_avatar', JSON.stringify(finalAvatar));
        saveStoredAuthSession({
          username: targetUsername,
          profileId: targetProfileId,
          hasPassword: Boolean(primaryHash),
          authenticated: true,
          authProvider: canonicalAccountPayload.provider as AuthProviderType,
        });
        try {
          const { syncPetWalletFromCloud } = await import('./petService');
          await syncPetWalletFromCloud();
        } catch {}
        window.dispatchEvent(new CustomEvent('cag_profile_update'));
        window.dispatchEvent(new CustomEvent('cag_auth_changed'));
      }

      try {
        localStorage.setItem(ADRIAN_MERGE_DONE_KEY, '1');
      } catch {}

      return {
        merged: true,
        targetProfileId,
        mergedCount: legacyDocIdsToDeleteAcc.size + legacyDocIdsToDeleteProf.size,
      };
    } catch (err) {
      console.warn('Adrian merge notice:', err);
      return { merged: false, targetProfileId: '', mergedCount: 0 };
    }
  })();

  const res = await adrianMergePromise;
  if (!res.merged) {
    adrianMergePromise = null;
  }
  return res;
}

const ELIZABETH_MERGE_DONE_KEY = 'cag_elsbeth_merged_into_elizabeth_v1';
let elizabethMergePromise: Promise<{ merged: boolean; targetProfileId: string; mergedCount: number }> | null = null;

/**
 * Merges legacy account "Elsbeth" into the unified "Elizabeth" account:
 * combines password hashes, email, stats, hearts, coins, pets, unlocked cosmetics,
 * owned maps/collab maps/worlds/addons/plugins/survival mods/sound tracks/servers/chats/gifts/forums,
 * and removes duplicate source records. Safe and idempotent across repeated invocations.
 */
export async function mergeLegacyAccountsIntoElizabeth_(force = false): Promise<{
  merged: boolean;
  targetProfileId: string;
  mergedCount: number;
}> {
  if (!force && elizabethMergePromise) {
    return elizabethMergePromise;
  }

  elizabethMergePromise = (async () => {
    const targetUsername = 'Elizabeth';
    const targetLower = 'elizabeth';
    const legacyLowers = new Set(['elsbeth']);
    const allLowers = new Set(['elsbeth', 'elizabeth']);

    try {
      const [
        accountsSnap,
        profilesSnap,
        mapsSnap,
        collabSnap,
        worldsSnap,
        addonsSnap,
        pluginsSnap,
        modsSnap,
        soundsSnap,
        survivalSnap,
        chatSnap,
        giftsSnap,
        forumsSnap,
        walletsSnap,
      ] = await Promise.all([
        getDocs(collection(db, 'accounts')).catch(() => null),
        getDocs(collection(db, 'profiles')).catch(() => null),
        getDocs(collection(db, 'maps')).catch(() => null),
        getDocs(collection(db, 'map_collab')).catch(() => null),
        getDocs(collection(db, 'worlds')).catch(() => null),
        getDocs(collection(db, 'addons')).catch(() => null),
        getDocs(collection(db, 'plugins')).catch(() => null),
        getDocs(collection(db, 'survival_mods')).catch(() => null),
        getDocs(collection(db, 'sound_tracks')).catch(() => null),
        getDocs(collection(db, 'survival_servers')).catch(() => null),
        getDocs(collection(db, 'chat_rooms')).catch(() => null),
        getDocs(collection(db, 'gifts')).catch(() => null),
        getDocs(collection(db, 'forums')).catch(() => null),
        getDocs(collection(db, 'pet_wallets')).catch(() => null),
      ]);

      const matchingAccounts: Array<{ docId: string; data: Record<string, any> }> = [];
      const matchingProfiles: Array<{ docId: string; data: Record<string, any> }> = [];

      accountsSnap?.forEach((d) => {
        const dt = d.data() || {};
        const unameLower = String(dt.usernameLower || dt.username || dt.name || '').trim().toLowerCase();
        const docLower = d.id.trim().toLowerCase();
        if (allLowers.has(unameLower) || allLowers.has(docLower)) {
          matchingAccounts.push({ docId: d.id, data: dt });
        }
      });

      profilesSnap?.forEach((d) => {
        const dt = d.data() || {};
        const nameLower = String(dt.nameLower || dt.name || '').trim().toLowerCase();
        const docLower = d.id.trim().toLowerCase();
        if (allLowers.has(nameLower) || allLowers.has(docLower)) {
          matchingProfiles.push({ docId: d.id, data: dt });
        }
      });

      const localProf = getMyProfile();
      const localSession = getStoredAuthSession();
      const localNameLower = String(localProf.name || '').trim().toLowerCase();
      const localSessLower = String(localSession?.username || '').trim().toLowerCase();
      const localIsElizabethAlias = allLowers.has(localNameLower) || allLowers.has(localSessLower);

      if (matchingAccounts.length === 0 && matchingProfiles.length === 0 && !localIsElizabethAlias) {
        return { merged: false, targetProfileId: '', mergedCount: 0 };
      }

      // Pick canonical target profileId: prefer Elizabeth > Elsbeth > local
      const pickOrder = ['elizabeth', 'elsbeth'];
      let targetProfileId = '';
      for (const wanted of pickOrder) {
        const acc = matchingAccounts.find(
          (a) =>
            String(a.data.usernameLower || a.data.username || '').trim().toLowerCase() === wanted &&
            String(a.data.profileId || '').trim()
        );
        if (acc) {
          targetProfileId = String(acc.data.profileId || acc.docId).trim();
          break;
        }
        const prof = matchingProfiles.find(
          (p) => String(p.data.nameLower || p.data.name || '').trim().toLowerCase() === wanted
        );
        if (prof) {
          targetProfileId = prof.docId;
          break;
        }
      }
      if (!targetProfileId && localIsElizabethAlias) {
        targetProfileId = localProf.id || `ply_${Date.now()}_elizabeth`;
      }
      if (!targetProfileId) {
        targetProfileId = 'elizabeth';
      }

      const sourceIds = new Set<string>([targetProfileId]);
      for (const a of matchingAccounts) {
        sourceIds.add(a.docId);
        if (a.data.profileId) sourceIds.add(String(a.data.profileId));
      }
      for (const p of matchingProfiles) {
        sourceIds.add(p.docId);
      }
      if (localIsElizabethAlias && localProf.id) {
        sourceIds.add(localProf.id);
      }

      const legacyDocIdsToDeleteAcc = new Set<string>();
      const legacyDocIdsToDeleteProf = new Set<string>();
      for (const a of matchingAccounts) {
        if (a.docId !== targetProfileId) legacyDocIdsToDeleteAcc.add(a.docId);
      }
      for (const p of matchingProfiles) {
        if (p.docId !== targetProfileId) legacyDocIdsToDeleteProf.add(p.docId);
      }

      const now = new Date().toISOString();

      // Sort accounts so target (Elizabeth) wins ties over Elsbeth
      const sortedAccounts = [...matchingAccounts].sort((a, b) => {
        const al = String(a.data.usernameLower || a.data.username || '').toLowerCase();
        const bl = String(b.data.usernameLower || b.data.username || '').toLowerCase();
        return pickOrder.indexOf(al) - pickOrder.indexOf(bl);
      });

      const localHash = localIsElizabethAlias ? localStorage.getItem('cag_local_password_hash') || '' : '';
      const primaryHash =
        sortedAccounts.find((a) => a.data.passwordHash)?.data.passwordHash || localHash;
      const allHashes = Array.from(
        new Set(
          [
            ...sortedAccounts.flatMap((a) => [
              a.data.passwordHash,
              ...(Array.isArray(a.data.alternatePasswordHashes) ? a.data.alternatePasswordHashes : []),
            ]),
            localHash,
          ].filter((h): h is string => typeof h === 'string' && h.length > 0)
        )
      );

      const bestEmailAcc =
        sortedAccounts.find((a) => a.data.emailVerified && a.data.email) ||
        sortedAccounts.find((a) => a.data.email);
      const mergedOwnedMapIds = Array.from(
        new Set(
          sortedAccounts.flatMap((a) =>
            Array.isArray(a.data.ownedMapIds) ? a.data.ownedMapIds.map(String) : []
          )
        )
      );
      const earliestCreatedAt =
        sortedAccounts
          .map((a) => String(a.data.createdAt || ''))
          .filter(Boolean)
          .sort()[0] || now;

      const canonicalAccountPayload: Record<string, any> = {
        username: targetUsername,
        usernameLower: targetLower,
        profileId: targetProfileId,
        passwordHash: primaryHash,
        alternatePasswordHashes: allHashes,
        email: bestEmailAcc?.data.email || '',
        emailVerified: Boolean(bestEmailAcc?.data.emailVerified),
        provider: sortedAccounts.find((a) => a.data.provider)?.data.provider || 'password',
        ownedMapIds: mergedOwnedMapIds,
        createdAt: earliestCreatedAt,
        updatedAt: now,
      };
      await setDoc(doc(db, 'accounts', targetProfileId), canonicalAccountPayload, { merge: true }).catch(
        () => {}
      );

      const safeJsonArray = <T,>(raw: unknown): T[] => {
        if (Array.isArray(raw)) return raw as T[];
        if (typeof raw === 'string' && raw.trim()) {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed as T[];
          } catch {}
        }
        return [];
      };

      // Merge profiles + profile wallet fields idempotently using mergedSourceIds
      const existingTargetProf =
        matchingProfiles.find((p) => p.docId === targetProfileId)?.data || {};
      const alreadyMergedProfIds = new Set<string>(
        Array.isArray(existingTargetProf.mergedSourceIds)
          ? existingTargetProf.mergedSourceIds.map(String)
          : []
      );
      alreadyMergedProfIds.add(targetProfileId);

      let mapsCleared = Number(existingTargetProf.mapsCleared || 0);
      let mapsCreated = Number(existingTargetProf.mapsCreated || 0);
      let partiesPlayed = Number(existingTargetProf.partiesPlayed || 0);
      let partiesWon = Number(existingTargetProf.partiesWon || 0);
      let addonsCreated = Number(existingTargetProf.addonsCreated || 0);
      let hearts = Math.max(
        0,
        Number(existingTargetProf.hearts || 0),
        Number(existingTargetProf.totalLikesCount || 0)
      );

      let profCoins = Math.max(0, Math.floor(Number(existingTargetProf.coins || 0)));
      const profPets: any[] = safeJsonArray<any>(existingTargetProf.petsJson);
      const seenProfPetKeys = new Set<string>(
        profPets.map((p, idx) => String(p?.instanceId || `${p?.petId || p?.id || 'pet'}_${idx}`))
      );
      const profEquipped = new Set<string>(
        safeJsonArray<string>(existingTargetProf.equippedPetIdsJson).map(String)
      );
      const profCosmetics = new Set<string>(
        safeJsonArray<string>(existingTargetProf.unlockedCosmeticsJson).map(String)
      );
      const profStarterClaimed = new Set<string>(
        safeJsonArray<string>(existingTargetProf.starterClaimedIdsJson).map(String)
      );
      const profSeenUpdates = new Set<string>(
        safeJsonArray<string>(existingTargetProf.seenUpdateIdsJson).map(String)
      );
      let profDailyStreak = Math.max(0, Number(existingTargetProf.dailyStreak || 0));
      let profLastDailyDay = String(existingTargetProf.lastDailyRewardDay || '');
      let profLastDailyAt = String(existingTargetProf.lastDailyRewardAt || '');
      let profStarterDone = Boolean(existingTargetProf.starterChoiceCompleted);

      for (const p of matchingProfiles) {
        if (p.docId === targetProfileId || alreadyMergedProfIds.has(p.docId)) continue;
        mapsCleared += Number(p.data.mapsCleared || 0);
        mapsCreated += Number(p.data.mapsCreated || 0);
        partiesPlayed += Number(p.data.partiesPlayed || 0);
        partiesWon += Number(p.data.partiesWon || 0);
        addonsCreated += Number(p.data.addonsCreated || 0);
        hearts += Math.max(0, Number(p.data.hearts || 0), Number(p.data.totalLikesCount || 0));

        profCoins += Math.max(0, Math.floor(Number(p.data.coins || 0)));
        for (const pet of safeJsonArray<any>(p.data.petsJson)) {
          if (!pet || typeof pet !== 'object') continue;
          let iid = String(pet.instanceId || `${pet.petId || pet.id || 'pet'}_${Math.random().toString(36).slice(2, 7)}`);
          if (seenProfPetKeys.has(iid)) {
            iid = `merged_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
          }
          seenProfPetKeys.add(iid);
          profPets.push({ ...pet, instanceId: iid });
        }
        for (const eq of safeJsonArray<string>(p.data.equippedPetIdsJson)) {
          if (profEquipped.size < 2 && eq) profEquipped.add(String(eq));
        }
        for (const c of safeJsonArray<string>(p.data.unlockedCosmeticsJson)) {
          if (c) profCosmetics.add(String(c));
        }
        for (const sc of safeJsonArray<string>(p.data.starterClaimedIdsJson)) {
          if (sc) profStarterClaimed.add(String(sc));
        }
        for (const su of safeJsonArray<string>(p.data.seenUpdateIdsJson)) {
          if (su) profSeenUpdates.add(String(su));
        }
        profDailyStreak = Math.max(profDailyStreak, Number(p.data.dailyStreak || 0));
        if (!profLastDailyDay && p.data.lastDailyRewardDay) {
          profLastDailyDay = String(p.data.lastDailyRewardDay);
        }
        if (!profLastDailyAt && p.data.lastDailyRewardAt) {
          profLastDailyAt = String(p.data.lastDailyRewardAt);
        }
        profStarterDone = profStarterDone || Boolean(p.data.starterChoiceCompleted);
        alreadyMergedProfIds.add(p.docId);
      }

      const sortedProfiles = [...matchingProfiles].sort((a, b) => {
        const al = String(a.data.nameLower || a.data.name || '').toLowerCase();
        const bl = String(b.data.nameLower || b.data.name || '').toLowerCase();
        return pickOrder.indexOf(al) - pickOrder.indexOf(bl);
      });

      let chosenAvatar: AvatarConfig = {
        name: targetUsername,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      };
      let foundCloudAvatar = false;
      for (const p of sortedProfiles) {
        try {
          if (p.data.avatarJson) {
            chosenAvatar = { ...JSON.parse(String(p.data.avatarJson)), name: targetUsername };
            foundCloudAvatar = true;
            break;
          }
        } catch {}
      }
      if ((!foundCloudAvatar || localNameLower === targetLower) && localIsElizabethAlias && localProf.avatar) {
        chosenAvatar = { ...stripLocalSkinFromAvatar(localProf.avatar), name: targetUsername };
      }
      const cleanAvatar = stripLocalSkinFromAvatar({ ...chosenAvatar, name: targetUsername });

      // Also check legacy pet_wallets collection docs and fold any unmerged wallets into profCoins/profPets
      const sourceWallets: Array<{ docId: string; wallet: Record<string, any> }> = [];
      walletsSnap?.forEach((d) => {
        const dt = d.data() || {};
        const docLower = d.id.trim().toLowerCase();
        if (sourceIds.has(d.id) || legacyLowers.has(docLower) || docLower === targetLower) {
          let parsed: Record<string, any> = dt;
          try {
            if (dt.walletJson) parsed = JSON.parse(String(dt.walletJson));
          } catch {}
          sourceWallets.push({ docId: d.id, wallet: parsed });
        }
      });

      const migrationWrites: Promise<any>[] = [];

      if (sourceWallets.length > 0) {
        const targetWalletEntry = sourceWallets.find((w) => w.docId === targetProfileId);
        const baseWallet: Record<string, any> = targetWalletEntry?.wallet
          ? { ...targetWalletEntry.wallet }
          : {
              coins: profCoins,
              ownedPets: profPets,
              equippedPetIds: Array.from(profEquipped),
              unlockedCosmetics: Array.from(profCosmetics),
            };
        const mergedWalletSources = new Set<string>(
          Array.isArray(baseWallet.mergedWalletIds) ? baseWallet.mergedWalletIds.map(String) : []
        );
        mergedWalletSources.add(targetProfileId);

        let wCoins = Math.max(profCoins, Number(baseWallet.coins || 0));
        if (Array.isArray(baseWallet.ownedPets)) {
          for (const pet of baseWallet.ownedPets) {
            const key = String(pet?.instanceId || `${pet?.petId || pet?.id || ''}_${pet?.acquiredAt || ''}`);
            if (pet && !seenProfPetKeys.has(key)) {
              seenProfPetKeys.add(key);
              profPets.push(pet);
            }
          }
        }
        if (Array.isArray(baseWallet.unlockedCosmetics)) {
          for (const c of baseWallet.unlockedCosmetics) profCosmetics.add(String(c));
        }
        if (Array.isArray(baseWallet.equippedPetIds)) {
          for (const eq of baseWallet.equippedPetIds) {
            if (profEquipped.size < 2) profEquipped.add(String(eq));
          }
        }

        for (const sw of sourceWallets) {
          if (sw.docId === targetProfileId || mergedWalletSources.has(sw.docId)) continue;
          wCoins += Math.max(0, Number(sw.wallet.coins || 0));
          if (Array.isArray(sw.wallet.ownedPets)) {
            for (const pet of sw.wallet.ownedPets) {
              const key = String(pet?.instanceId || `${pet?.petId || pet?.id || ''}_${pet?.acquiredAt || ''}`);
              if (pet && !seenProfPetKeys.has(key)) {
                seenProfPetKeys.add(key);
                profPets.push(pet);
              }
            }
          }
          if (Array.isArray(sw.wallet.unlockedCosmetics)) {
            for (const c of sw.wallet.unlockedCosmetics) profCosmetics.add(String(c));
          }
          if (Array.isArray(sw.wallet.equippedPetIds)) {
            for (const eq of sw.wallet.equippedPetIds) {
              if (profEquipped.size < 2) profEquipped.add(String(eq));
            }
          }
          mergedWalletSources.add(sw.docId);
          migrationWrites.push(deleteDoc(doc(db, 'pet_wallets', sw.docId)).catch(() => {}));
        }

        profCoins = wCoins;
        const mergedWalletDoc = {
          ...baseWallet,
          coins: profCoins,
          ownedPets: profPets,
          equippedPetIds: Array.from(profEquipped),
          unlockedCosmetics: Array.from(profCosmetics),
          mergedWalletIds: Array.from(mergedWalletSources),
          updatedAt: now,
        };
        migrationWrites.push(
          setDoc(
            doc(db, 'pet_wallets', targetProfileId),
            {
              profileId: targetProfileId,
              walletJson: JSON.stringify(mergedWalletDoc),
              coins: profCoins,
              updatedAt: now,
            },
            { merge: true }
          ).catch(() => {})
        );
      }

      const canonicalProfilePayload = {
        id: targetProfileId,
        name: targetUsername,
        nameLower: targetLower,
        avatarJson: JSON.stringify(cleanAvatar),
        isPublic: existingTargetProf.isPublic !== undefined ? Boolean(existingTargetProf.isPublic) : true,
        mapsCleared,
        mapsCreated,
        partiesPlayed,
        partiesWon,
        addonsCreated,
        hearts,
        totalLikesCount: hearts,
        coins: profCoins,
        petsJson: JSON.stringify(profPets),
        equippedPetIdsJson: JSON.stringify(Array.from(profEquipped).slice(0, 2)),
        unlockedCosmeticsJson: JSON.stringify(Array.from(profCosmetics)),
        starterClaimedIdsJson: JSON.stringify(Array.from(profStarterClaimed)),
        starterChoiceCompleted: profStarterDone,
        dailyStreak: profDailyStreak,
        ...(profLastDailyDay ? { lastDailyRewardDay: profLastDailyDay } : {}),
        ...(profLastDailyAt ? { lastDailyRewardAt: profLastDailyAt } : {}),
        seenUpdateIdsJson: JSON.stringify(Array.from(profSeenUpdates)),
        mergedSourceIds: Array.from(alreadyMergedProfIds),
        updatedAt: now,
      };
      await setDoc(doc(db, 'profiles', targetProfileId), canonicalProfilePayload, { merge: true }).catch(
        () => {}
      );

      // Reassign authored maps, map_collab, worlds, addons, plugins, survival_mods, sounds, servers, chats, gifts, forums
      const isSourceAuthor = (authorId?: unknown, authorName?: unknown): boolean => {
        const aid = String(authorId || '').trim();
        const aname = String(authorName || '').trim().toLowerCase();
        return (Boolean(aid) && sourceIds.has(aid)) || allLowers.has(aname);
      };

      mapsSnap?.forEach((d) => {
        const dt = d.data() || {};
        const patch: Record<string, any> = {};
        if (isSourceAuthor(dt.authorId, dt.authorName)) {
          if (dt.authorId !== targetProfileId || dt.authorName !== targetUsername) {
            patch.authorId = targetProfileId;
            patch.authorName = targetUsername;
          }
        }
        if (isSourceAuthor(dt.worldRecordHolderId, dt.worldRecordHolderName)) {
          if (dt.worldRecordHolderId !== targetProfileId || dt.worldRecordHolderName !== targetUsername) {
            patch.worldRecordHolderId = targetProfileId;
            patch.worldRecordHolderName = targetUsername;
          }
        }
        if (isSourceAuthor(dt.petWorldRecordHolderId, dt.petWorldRecordHolderName)) {
          if (dt.petWorldRecordHolderId !== targetProfileId || dt.petWorldRecordHolderName !== targetUsername) {
            patch.petWorldRecordHolderId = targetProfileId;
            patch.petWorldRecordHolderName = targetUsername;
          }
        }
        const rawCollabIds: string[] = Array.isArray(dt.collaboratorIds)
          ? dt.collaboratorIds.map(String)
          : [];
        if (rawCollabIds.some((cid) => cid !== targetProfileId && sourceIds.has(cid))) {
          patch.collaboratorIds = Array.from(
            new Set(rawCollabIds.map((cid) => (sourceIds.has(cid) ? targetProfileId : cid)))
          );
          const parsedCollabs = safeJsonArray<any>(dt.collaboratorsJson);
          if (parsedCollabs.length > 0) {
            const seenCollab = new Set<string>();
            const nextCollabs: any[] = [];
            for (const c of parsedCollabs) {
              const oldCid = String(c?.id || '');
              const isSrc = sourceIds.has(oldCid) || allLowers.has(String(c?.name || '').trim().toLowerCase());
              const cid = isSrc ? targetProfileId : oldCid;
              const cname = isSrc ? targetUsername : String(c?.name || 'Creator');
              if (cid && !seenCollab.has(cid)) {
                seenCollab.add(cid);
                nextCollabs.push({ ...c, id: cid, name: cname });
              }
            }
            patch.collaboratorsJson = JSON.stringify(nextCollabs).slice(0, 16000);
          }
        }
        if (Object.keys(patch).length > 0) {
          migrationWrites.push(setDoc(doc(db, 'maps', d.id), patch, { merge: true }).catch(() => {}));
        }
      });

      collabSnap?.forEach((d) => {
        const dt = d.data() || {};
        const patch: Record<string, any> = {};
        if (isSourceAuthor(dt.ownerId, dt.ownerName)) {
          if (dt.ownerId !== targetProfileId || dt.ownerName !== targetUsername) {
            patch.ownerId = targetProfileId;
            patch.ownerName = targetUsername;
          }
        }
        const rawCollabIds: string[] = Array.isArray(dt.collaboratorIds)
          ? dt.collaboratorIds.map(String)
          : [];
        if (rawCollabIds.some((cid) => cid !== targetProfileId && sourceIds.has(cid))) {
          patch.collaboratorIds = Array.from(
            new Set(rawCollabIds.map((cid) => (sourceIds.has(cid) ? targetProfileId : cid)))
          );
        }
        if (Object.keys(patch).length > 0) {
          migrationWrites.push(setDoc(doc(db, 'map_collab', d.id), patch, { merge: true }).catch(() => {}));
        }
      });

      worldsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (
          isSourceAuthor(dt.authorId, dt.authorName) &&
          (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
        ) {
          migrationWrites.push(
            setDoc(
              doc(db, 'worlds', d.id),
              { authorId: targetProfileId, authorName: targetUsername },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      addonsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (
          isSourceAuthor(dt.authorId, dt.authorName) &&
          (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
        ) {
          migrationWrites.push(
            setDoc(
              doc(db, 'addons', d.id),
              { authorId: targetProfileId, authorName: targetUsername },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      pluginsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (
          isSourceAuthor(dt.authorId, dt.authorName) &&
          (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
        ) {
          migrationWrites.push(
            setDoc(
              doc(db, 'plugins', d.id),
              { authorId: targetProfileId, authorName: targetUsername },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      modsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (
          isSourceAuthor(dt.authorId, dt.authorName) &&
          (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
        ) {
          migrationWrites.push(
            setDoc(
              doc(db, 'survival_mods', d.id),
              { authorId: targetProfileId, authorName: targetUsername },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      soundsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (
          isSourceAuthor(dt.authorId, dt.authorName) &&
          (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
        ) {
          let nextTrackJson = typeof dt.trackJson === 'string' ? dt.trackJson : undefined;
          if (nextTrackJson) {
            try {
              const parsed = JSON.parse(nextTrackJson);
              parsed.authorId = targetProfileId;
              parsed.authorName = targetUsername;
              nextTrackJson = JSON.stringify(parsed);
            } catch {}
          }
          migrationWrites.push(
            setDoc(
              doc(db, 'sound_tracks', d.id),
              {
                authorId: targetProfileId,
                authorName: targetUsername,
                ...(nextTrackJson ? { trackJson: nextTrackJson } : {}),
              },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      survivalSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (
          isSourceAuthor(dt.ownerId, dt.ownerName) &&
          (dt.ownerId !== targetProfileId || dt.ownerName !== targetUsername)
        ) {
          migrationWrites.push(
            setDoc(
              doc(db, 'survival_servers', d.id),
              { ownerId: targetProfileId, ownerName: targetUsername },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      chatSnap?.forEach((d) => {
        const dt = d.data() || {};
        const mIds: string[] = Array.isArray(dt.memberIds) ? dt.memberIds.map(String) : [];
        const mNames: string[] = Array.isArray(dt.memberNames) ? dt.memberNames.map(String) : [];
        const hasSourceId = mIds.some((id) => id !== targetProfileId && sourceIds.has(id));
        const hasSourceCreator = isSourceAuthor(dt.createdById, dt.createdByName);
        const hasLegacyName = mNames.some((n) => legacyLowers.has(n.trim().toLowerCase()));
        if (hasSourceId || hasLegacyName || (hasSourceCreator && dt.createdByName !== targetUsername)) {
          const nextMemberIds = Array.from(
            new Set(mIds.map((id) => (sourceIds.has(id) ? targetProfileId : id)))
          );
          const nextMemberNames = Array.from(
            new Set(mNames.map((n) => (allLowers.has(n.trim().toLowerCase()) ? targetUsername : n)))
          );
          migrationWrites.push(
            setDoc(
              doc(db, 'chat_rooms', d.id),
              {
                memberIds: nextMemberIds,
                memberNames: nextMemberNames,
                ...(hasSourceCreator ? { createdById: targetProfileId, createdByName: targetUsername } : {}),
              },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      giftsSnap?.forEach((d) => {
        const dt = d.data() || {};
        const toLower = String(dt.toUsernameLower || dt.toUsername || '').trim().toLowerCase();
        const toId = String(dt.toUserId || '').trim();
        if (
          (sourceIds.has(toId) || allLowers.has(toLower)) &&
          (toId !== targetProfileId || dt.toUsername !== targetUsername || toLower !== targetLower)
        ) {
          migrationWrites.push(
            setDoc(
              doc(db, 'gifts', d.id),
              {
                toUserId: targetProfileId,
                toUsername: targetUsername,
                toUsernameLower: targetLower,
              },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      forumsSnap?.forEach((d) => {
        const dt = d.data() || {};
        if (
          isSourceAuthor(dt.authorId, dt.authorName) &&
          (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
        ) {
          migrationWrites.push(
            setDoc(
              doc(db, 'forums', d.id),
              { authorId: targetProfileId, authorName: targetUsername },
              { merge: true }
            ).catch(() => {})
          );
        }
      });

      // Delete duplicate source accounts & profiles (data safely preserved in canonical targetProfileId)
      for (const oldAccId of legacyDocIdsToDeleteAcc) {
        migrationWrites.push(deleteDoc(doc(db, 'accounts', oldAccId)).catch(() => {}));
      }
      for (const oldProfId of legacyDocIdsToDeleteProf) {
        migrationWrites.push(deleteDoc(doc(db, 'profiles', oldProfId)).catch(() => {}));
      }

      await Promise.all(migrationWrites);

      if (localIsElizabethAlias) {
        const finalAvatar = attachLocalSkinToAvatar({ ...chosenAvatar, name: targetUsername });
        const finalProfile: PlayerProfile = {
          id: targetProfileId,
          name: targetUsername,
          avatar: finalAvatar,
          isPublic: true,
          mapsCleared,
          mapsCreated,
          partiesPlayed,
          partiesWon,
          addonsCreated,
          updatedAt: now,
        };
        localStorage.setItem('cag_party_player_id', targetProfileId);
        localStorage.setItem('cag_my_creator_id', targetProfileId);
        localStorage.setItem('cag_player_profile', JSON.stringify(finalProfile));
        localStorage.setItem('cag_player_avatar', JSON.stringify(finalAvatar));
        saveStoredAuthSession({
          username: targetUsername,
          profileId: targetProfileId,
          hasPassword: Boolean(primaryHash),
          authenticated: true,
          authProvider: canonicalAccountPayload.provider as AuthProviderType,
        });
        try {
          const { syncPetWalletFromCloud } = await import('./petService');
          await syncPetWalletFromCloud();
        } catch {}
        window.dispatchEvent(new CustomEvent('cag_profile_update'));
        window.dispatchEvent(new CustomEvent('cag_auth_changed'));
      }

      try {
        localStorage.setItem(ELIZABETH_MERGE_DONE_KEY, '1');
      } catch {}

      return {
        merged: true,
        targetProfileId,
        mergedCount: legacyDocIdsToDeleteAcc.size + legacyDocIdsToDeleteProf.size,
      };
    } catch (err) {
      console.warn('Elizabeth merge notice:', err);
      return { merged: false, targetProfileId: '', mergedCount: 0 };
    }
  })();

  const res = await elizabethMergePromise;
  if (!res.merged) {
    elizabethMergePromise = null;
  }
  return res;
}

// Run idempotent background check on startup if current profile matches a merged account family
if (typeof window !== 'undefined') {
  try {
    const curProfName = String(getMyProfile().name || '').trim().toLowerCase();
    const curSessName = String(getStoredAuthSession()?.username || '').trim().toLowerCase();
    if (
      !localStorage.getItem(ADRIAN_MERGE_DONE_KEY) &&
      (ADRIAN_MERGE_SOURCE_LOWERS.has(curProfName) || ADRIAN_MERGE_SOURCE_LOWERS.has(curSessName))
    ) {
      void mergeLegacyAccountsIntoAdrian_();
    }
    if (
      !localStorage.getItem(ELIZABETH_MERGE_DONE_KEY) &&
      (ELIZABETH_MERGE_SOURCE_LOWERS.has(curProfName) || ELIZABETH_MERGE_SOURCE_LOWERS.has(curSessName))
    ) {
      void mergeLegacyAccountsIntoElizabeth_();
    }
  } catch {}
}

// ---------------------------------------------------------------------------
// QR Code Login Tickets (`/qr_logins/{ticketId}`)
// ---------------------------------------------------------------------------

export async function createQrLoginTicket(): Promise<{
  qrPayload: string;
  ticketId: string;
  expiresAtMs: number;
}> {
  const profile = getMyProfile();
  const session = getStoredAuthSession();
  const rawNameLower = String(profile.name || '').trim().toLowerCase();
  if (rawNameLower === 'adrian' || rawNameLower === 'dev_') {
    await mergeLegacyAccountsIntoAdrian_();
  } else if (rawNameLower === 'elsbeth') {
    await mergeLegacyAccountsIntoElizabeth_();
  }
  const resolvedProfile = getMyProfile();

  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const secret = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const ticketId = `qr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const nowMs = Date.now();
  const expiresAtMs = nowMs + 5 * 60 * 1000;
  const secretHash = await hashPassword(secret);

  await setDoc(doc(db, 'qr_logins', ticketId), {
    ticketId,
    secretHash,
    profileId: resolvedProfile.id,
    username: resolvedProfile.name || 'Player',
    authProvider: session?.authProvider || 'password',
    hasPassword: Boolean(session?.hasPassword),
    createdAtMs: nowMs,
    expiresAtMs,
    used: false,
  });

  return {
    qrPayload: `cubio-login:${ticketId}:${secret}`,
    ticketId,
    expiresAtMs,
  };
}

export async function loginWithQrToken(
  rawQrText: string,
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const raw = rawQrText.trim();
  if (!raw) {
    return { success: false, error: 'Empty QR code data.' };
  }

  let tokenStr = raw;
  if (raw.includes('cubio-login:')) {
    const idx = raw.indexOf('cubio-login:');
    tokenStr = raw.slice(idx).trim();
  }

  const parts = tokenStr.split(':');
  if (parts.length !== 3 || parts[0] !== 'cubio-login') {
    return {
      success: false,
      error: 'Invalid QR code. Generate a Device Login QR code from Profile or Account Security.',
    };
  }

  const [, ticketId, secret] = parts;
  if (!ticketId || !secret) {
    return { success: false, error: 'Incomplete QR login token.' };
  }

  try {
    onProgress?.(20, 'Checking QR login ticket...');
    const snap = await getDoc(doc(db, 'qr_logins', ticketId));
    if (!snap.exists()) {
      return { success: false, error: 'QR login code was not found.' };
    }
    const ticket = snap.data() || {};
    if (ticket.used) {
      return { success: false, error: 'This QR code has already been used. Generate a new one.' };
    }
    if (Date.now() > Number(ticket.expiresAtMs || 0)) {
      return { success: false, error: 'This QR code expired. Generate a fresh QR code.' };
    }

    onProgress?.(45, 'Verifying QR security token...');
    const computedSecretHash = await hashPassword(secret);
    if (computedSecretHash !== String(ticket.secretHash || '')) {
      return { success: false, error: 'Invalid QR login signature.' };
    }

    // Consume ticket one-time use
    await setDoc(
      doc(db, 'qr_logins', ticketId),
      { used: true, usedAtMs: Date.now() },
      { merge: true }
    ).catch(() => {});

    let targetProfileId = String(ticket.profileId || '').trim();
    let targetUsername = String(ticket.username || 'Player').trim() || 'Player';
    if (ADRIAN_MERGE_SOURCE_LOWERS.has(targetUsername.toLowerCase())) {
      const mRes = await mergeLegacyAccountsIntoAdrian_();
      if (mRes.targetProfileId) {
        targetProfileId = mRes.targetProfileId;
        targetUsername = 'Adrian_';
      }
    } else if (ELIZABETH_MERGE_SOURCE_LOWERS.has(targetUsername.toLowerCase())) {
      const mRes = await mergeLegacyAccountsIntoElizabeth_();
      if (mRes.targetProfileId) {
        targetProfileId = mRes.targetProfileId;
        targetUsername = 'Elizabeth';
      }
    }

    onProgress?.(68, 'Loading profile, maps & pets...');
    const [profileSnap] = await Promise.all([
      getDoc(doc(db, 'profiles', targetProfileId)).catch(() => null),
      import('./mapStorage')
        .then(({ syncUserOwnedMapsFromCloud }) => syncUserOwnedMapsFromCloud(targetProfileId, targetUsername))
        .catch(() => []),
    ]);

    let loadedProfile: PlayerProfile;
    if (profileSnap && profileSnap.exists()) {
      const pData = profileSnap.data();
      let avatar: AvatarConfig = {
        name: String(pData.name || targetUsername),
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      };
      try {
        if (pData.avatarJson) avatar = JSON.parse(String(pData.avatarJson));
      } catch {}
      avatar = attachLocalSkinToAvatar({
        ...stripLocalSkinFromAvatar(avatar),
        name: String(pData.name || targetUsername),
      });
      const avatarTs = String(pData.avatarUpdatedAt || pData.updatedAt || new Date().toISOString());
      loadedProfile = {
        id: targetProfileId,
        name: String(pData.name || targetUsername),
        avatar,
        isPublic: pData.isPublic !== undefined ? Boolean(pData.isPublic) : true,
        mapsCleared: Number(pData.mapsCleared || 0),
        mapsCreated: Number(pData.mapsCreated || 0),
        partiesPlayed: Number(pData.partiesPlayed || 0),
        partiesWon: Number(pData.partiesWon || 0),
        addonsCreated: Number(pData.addonsCreated || 0),
        avatarUpdatedAt: avatarTs,
        updatedAt: String(pData.updatedAt || avatarTs),
      };
      setLastSyncedAvatarMeta(targetProfileId, Date.parse(avatarTs) || 0, pData.avatarWriterId ? String(pData.avatarWriterId) : undefined);
    } else {
      const nowIso = new Date().toISOString();
      loadedProfile = {
        id: targetProfileId,
        name: targetUsername,
        avatar: attachLocalSkinToAvatar({
          name: targetUsername,
          color: '#ffffff',
          eyeStyle: 'normal',
          hat: 'none',
          trail: 'none',
        }),
        isPublic: true,
        mapsCleared: 0,
        mapsCreated: 0,
        partiesPlayed: 0,
        partiesWon: 0,
        addonsCreated: 0,
        avatarUpdatedAt: nowIso,
        updatedAt: nowIso,
      };
    }

    clearAvatarLocalDirty(targetProfileId);
    clearWalletLocalDirty(targetProfileId);
    localStorage.setItem('cag_party_player_id', targetProfileId);
    localStorage.setItem('cag_my_creator_id', targetProfileId);
    localStorage.setItem('cag_player_profile', JSON.stringify(loadedProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(loadedProfile.avatar));

    saveStoredAuthSession({
      username: loadedProfile.name,
      profileId: targetProfileId,
      hasPassword: Boolean(ticket.hasPassword),
      authenticated: true,
      authProvider: (ticket.authProvider as AuthProviderType) || 'password',
    });

    onProgress?.(88, 'Syncing pets & coins...');
    try {
      const { syncPetWalletFromCloud } = await import('./petService');
      await syncPetWalletFromCloud();
    } catch {}

    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    onProgress?.(100, 'Signed in with QR code!');

    return { success: true, profile: loadedProfile };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to log in with QR code.',
    };
  }
}



